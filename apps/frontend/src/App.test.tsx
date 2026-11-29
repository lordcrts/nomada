import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App';
import { cartActions } from './features/cart/cart-slice';
import { CardTokenizationError } from './services/card-tokenizer';
import { mockApi } from './test/api-mock';
import { CART_ITEM, SHIPPING, acceptance, config, makeProduct, makeTransaction } from './test/fixtures';
import { renderWithStore } from './test/render';

const baseRoutes = () => ({
  'GET /products': () => ({ body: [makeProduct()] }),
  'GET /checkout/config': () => ({ body: config }),
  'GET /payments/acceptance-tokens': () => ({ body: acceptance }),
});

const user = () => userEvent.setup();

describe('App — full checkout flow', () => {
  it('buys a product end to end with a card', async () => {
    const { calls } = mockApi({
      ...baseRoutes(),
      'POST /transactions': () => ({
        status: 201,
        body: { transaction: makeTransaction({ variantId: 'sunset-40' }) },
      }),
      'POST /transactions/tx-1/payment': () => ({
        body: makeTransaction({ status: 'APPROVED', cardBrand: 'VISA', cardLastFour: '4242' }),
      }),
    });
    const tokenize = jest.fn().mockResolvedValue({ token: 'tok_ok', brand: 'VISA', lastFour: '4242' });
    const { store } = renderWithStore(<App />, { extra: { tokenize } });
    const u = user();

    // 1. Página de producto con stock
    expect(await screen.findByRole('heading', { name: /Nómada/ })).toBeInTheDocument();
    expect(screen.getByTestId('stock')).toHaveTextContent('10 unidades disponibles en Atardecer');
    expect(screen.getByRole('button', { name: 'Talla 44, agotada' })).toBeDisabled();

    // Sin talla, el CTA lo indica y lleva al selector de tallas (foco en la primera talla disponible)
    const [inlineCta] = screen.getAllByRole('button', { name: /Elige tu talla/ });
    expect(inlineCta).toBeEnabled();
    await u.click(inlineCta);
    expect(screen.getByRole('button', { name: 'Talla 40' })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Talla 40' }).parentElement?.className).toMatch(/nm-shake/);

    await u.click(screen.getByRole('button', { name: 'Talla 41' }));
    expect(screen.getByTestId('stock')).toHaveTextContent('¡Solo quedan 2 en talla 41!');
    await u.click(screen.getByRole('button', { name: 'Talla 40' }));
    await u.click(screen.getByRole('button', { name: 'Agregar uno' }));
    await u.click(screen.getByRole('button', { name: 'Quitar uno' }));
    await u.click(screen.getByRole('button', { name: 'Agregar al carrito' }));

    // 2. El bottom sheet del carrito se abre solo tras la animación de vuelo al carrito
    const sheet = await screen.findByRole('dialog', { name: 'Tu carrito' }, { timeout: 3000 });
    expect(within(sheet).getByText('Atardecer · Talla 40')).toBeInTheDocument();
    await u.click(within(sheet).getByRole('button', { name: /Pagar con tarjeta de crédito/ }));

    // 3. Paso de envío con validación
    await u.click(await screen.findByRole('button', { name: /Continuar al pago/ }));
    expect(screen.getByText('Escribe tu nombre completo.')).toBeInTheDocument();
    await u.click(screen.getByRole('button', { name: /Autocompletar/ }));
    await u.clear(screen.getByLabelText('Celular (+57)'));
    await u.type(screen.getByLabelText('Celular (+57)'), '300-123-4567');
    await u.selectOptions(screen.getByLabelText('Departamento'), 'Antioquia');
    await u.click(screen.getByRole('button', { name: /Continuar al pago/ }));

    // 4. Paso de pago: validación, detección de franquicia, tarjeta de prueba
    await u.click(await screen.findByRole('button', { name: /Revisar pedido/ }));
    expect(screen.getByText('El número de tarjeta está incompleto.')).toBeInTheDocument();
    await u.type(screen.getByLabelText('Número de tarjeta'), '5555');
    expect(screen.getAllByRole('img', { name: 'Mastercard' }).length).toBeGreaterThan(0);
    await u.click(screen.getByRole('button', { name: /Tarjeta aprobada/ }));
    expect(screen.getByLabelText('Número de tarjeta')).toHaveValue('4242 4242 4242 4242');
    expect(screen.getAllByRole('img', { name: 'VISA' }).length).toBeGreaterThan(0);
    await u.click(screen.getByLabelText('CVV'));
    expect(screen.getByTestId('card-preview')).toHaveClass('flip');
    await u.selectOptions(screen.getByLabelText('Cuotas'), '3');
    await u.click(screen.getByRole('button', { name: /Revisar pedido/ }));

    // 5. Backdrop de resumen: montos + consentimientos
    const summary = await screen.findByRole('dialog', { name: 'Resumen del pago' });
    const breakdown = within(summary).getByTestId('breakdown');
    expect(breakdown).toHaveTextContent('$289.900');
    expect(breakdown).toHaveTextContent('Tarifa base$3.000');
    expect(breakdown).toHaveTextContent('Envío$10.000');
    expect(breakdown).toHaveTextContent('$302.900');
    expect(within(summary).getByText('Pago en 3 cuotas')).toBeInTheDocument();
    expect(await within(summary).findByRole('link', { name: 'términos y condiciones' })).toHaveAttribute(
      'href',
      acceptance.acceptancePermalink,
    );

    await u.click(within(summary).getByRole('button', { name: /Pagar \$302.900/ }));
    expect(
      within(summary).getByText('Acepta ambas autorizaciones para completar el pago.'),
    ).toBeInTheDocument();
    // Muestra los consentimientos con el foco en la primera casilla sin marcar
    expect(within(summary).getAllByRole('checkbox')[0]).toHaveFocus();
    // Con solo el primero aceptado, el foco pasa al que falta
    await u.click(within(summary).getAllByRole('checkbox')[0]);
    await u.click(within(summary).getByRole('button', { name: /Pagar \$302.900/ }));
    expect(within(summary).getAllByRole('checkbox')[1]).toHaveFocus();
    await u.click(within(summary).getAllByRole('checkbox')[0]);
    for (const box of within(summary).getAllByRole('checkbox')) await u.click(box);
    await u.click(within(summary).getByRole('button', { name: /Pagar \$302.900/ }));

    // 6. Estado final
    expect(await screen.findByRole('heading', { name: '¡Pago aprobado!' })).toBeInTheDocument();
    expect(screen.getByText('CHK-TEST-0001')).toBeInTheDocument();
    expect(screen.getByText('VISA •••• 4242')).toBeInTheDocument();
    const created = calls.find((c) => c.key === 'POST /transactions')?.body as Record<string, unknown>;
    expect(created).toMatchObject({
      variantId: 'sunset-40',
      quantity: 1,
      customer: { phoneNumber: '+573001234567' },
    });
    expect(tokenize).toHaveBeenCalledTimes(1);

    // 7. De vuelta a la página de producto con el carrito vacío
    await u.click(screen.getByRole('button', { name: 'Seguir comprando' }));
    expect(await screen.findByRole('button', { name: 'Abrir carrito, vacío' })).toBeInTheDocument();
    expect(store.getState().checkout.screen).toBe('product');
  }, 20000);

  it('shows the rejection screen and lets the customer retry with another card', async () => {
    mockApi({
      ...baseRoutes(),
      'POST /transactions': () => ({ status: 201, body: { transaction: makeTransaction() } }),
      'POST /transactions/tx-1/payment': () => ({
        body: makeTransaction({
          status: 'DECLINED',
          statusMessage: 'Fondos insuficientes',
          cardBrand: 'VISA',
          cardLastFour: '1111',
        }),
      }),
    });
    const tokenize = jest.fn().mockResolvedValue({ token: 'tok_ko', brand: 'VISA', lastFour: '1111' });
    renderWithStore(<App />, {
      cart: { item: CART_ITEM },
      checkout: { screen: 'checkout', checkoutStep: 'payment', shipping: SHIPPING },
      extra: { tokenize },
    });
    const u = user();

    await u.click(await screen.findByRole('button', { name: /Tarjeta rechazada/ }));
    await u.click(screen.getByRole('button', { name: /Revisar pedido/ }));
    const summary = await screen.findByRole('dialog', { name: 'Resumen del pago' });
    await within(summary).findByRole('link', { name: 'términos y condiciones' });
    for (const box of within(summary).getAllByRole('checkbox')) await u.click(box);
    await u.click(within(summary).getByRole('button', { name: /Pagar/ }));

    expect(await screen.findByRole('heading', { name: 'Pago rechazado' })).toBeInTheDocument();
    expect(screen.getByText('Detalle: Fondos insuficientes')).toBeInTheDocument();
    expect(screen.getByText('VISA •••• 1111')).toBeInTheDocument();

    await u.click(screen.getByRole('button', { name: /Reintentar con otra tarjeta/ }));
    expect(await screen.findByLabelText('Número de tarjeta')).toHaveValue('');
  }, 15000);

  it('shows a tokenization error on the payment step', async () => {
    mockApi(baseRoutes());
    const tokenize = jest.fn().mockRejectedValue(new CardTokenizationError('No pudimos validar tu tarjeta.'));
    renderWithStore(<App />, {
      cart: { item: CART_ITEM },
      checkout: { screen: 'checkout', checkoutStep: 'payment', shipping: SHIPPING },
      extra: { tokenize },
    });
    const u = user();
    await u.click(await screen.findByRole('button', { name: /Tarjeta aprobada/ }));
    await u.click(screen.getByRole('button', { name: /Revisar pedido/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos validar tu tarjeta.');
  });

  it('edits shipping and payment from the summary and goes back with the header', async () => {
    mockApi(baseRoutes());
    const { store } = renderWithStore(<App />, {
      cart: { item: CART_ITEM },
      checkout: {
        screen: 'checkout',
        checkoutStep: 'summary',
        shipping: SHIPPING,
        payment: { token: 'tok', brand: 'MASTERCARD', lastFour: '4444', holder: 'LAURA', installments: 1 },
      },
    });
    const u = user();
    const summary = await screen.findByRole('dialog', { name: 'Resumen del pago' });
    expect(within(summary).getByText('Pago en 1 cuota')).toBeInTheDocument();
    await u.click(within(summary).getByRole('button', { name: 'Editar datos de envío' }));
    expect(await screen.findByLabelText('Nombre y apellido')).toHaveValue('Laura Gómez');
    await u.click(screen.getByRole('button', { name: 'Volver' }));
    expect(store.getState().checkout.screen).toBe('product');
  });

  it('closes the summary back to the card form', async () => {
    mockApi(baseRoutes());
    renderWithStore(<App />, {
      cart: { item: CART_ITEM },
      checkout: {
        screen: 'checkout',
        checkoutStep: 'summary',
        shipping: SHIPPING,
        payment: { token: 'tok', brand: 'VISA', lastFour: '4242', holder: 'LAURA', installments: 1 },
      },
    });
    const u = user();
    await u.click(await screen.findByRole('button', { name: 'Cerrar resumen' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Resumen del pago' })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('button', { name: /Revisar pedido/ })).toBeInTheDocument();
  });

  it('shows an error when acceptance tokens cannot be loaded', async () => {
    mockApi({
      ...baseRoutes(),
      'GET /payments/acceptance-tokens': () => ({ status: 502, body: { error: 'PAYMENT_GATEWAY_ERROR' } }),
    });
    renderWithStore(<App />, {
      cart: { item: CART_ITEM },
      checkout: {
        screen: 'checkout',
        checkoutStep: 'summary',
        shipping: SHIPPING,
        payment: { token: 'tok', brand: 'VISA', lastFour: '4242', holder: 'LAURA', installments: 1 },
      },
    });
    expect(await screen.findByText(/La pasarela de pagos no responde/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });
});

describe('App — states', () => {
  it('renders the load error with a retry', async () => {
    mockApi({
      'GET /products': () => ({ status: 500, body: {} }),
      'GET /checkout/config': () => ({ body: config }),
    });
    renderWithStore(<App />);
    expect(await screen.findByRole('heading', { name: 'No pudimos cargar la tienda' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  });

  it('handles an empty catalog', async () => {
    mockApi({ 'GET /products': () => ({ body: [] }), 'GET /checkout/config': () => ({ body: config }) });
    renderWithStore(<App />);
    expect(await screen.findByText('No hay productos disponibles por ahora.')).toBeInTheDocument();
  });

  it('opens and closes the cart sheet, empty and with items', async () => {
    mockApi(baseRoutes());
    const { store } = renderWithStore(<App />);
    const u = user();
    await u.click(await screen.findByRole('button', { name: 'Abrir carrito, vacío' }));
    expect(screen.getByText('Tu carrito está vacío')).toBeInTheDocument();
    await u.click(screen.getByRole('button', { name: 'Elegir talla' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    act(() => {
      store.dispatch(cartActions.add({ item: CART_ITEM, maxUnits: 5 }));
    });
    await u.click(screen.getByRole('button', { name: 'Abrir carrito, 1 producto' }));
    await u.click(screen.getByRole('button', { name: 'Agregar uno al carrito' }));
    expect(store.getState().cart.item?.quantity).toBe(2);
    await u.click(screen.getByRole('button', { name: 'Quitar uno del carrito' }));
    await u.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows a top-bar cart shortcut only when the cart has items, opening the cart sheet', async () => {
    mockApi(baseRoutes());
    const { store } = renderWithStore(<App />);
    await screen.findByRole('button', { name: 'Abrir carrito, vacío' });
    expect(screen.queryByRole('button', { name: /Ir al carrito/ })).not.toBeInTheDocument();

    act(() => {
      store.dispatch(cartActions.add({ item: CART_ITEM, maxUnits: 5 }));
    });
    await userEvent.click(screen.getByRole('button', { name: 'Ir al carrito, 1 producto' }));

    expect(screen.getByRole('dialog', { name: 'Tu carrito' })).toBeInTheDocument();
    expect(store.getState().cart.open).toBe(true);
  });

  it('disables the CTA when the selected color is sold out in every size', async () => {
    const product = makeProduct();
    const soldOut = {
      ...product,
      variants: product.variants.map((v) => (v.colorKey === 'ocean' ? { ...v, stock: 0 } : v)),
    };
    mockApi({ ...baseRoutes(), 'GET /products': () => ({ body: [soldOut] }) });
    renderWithStore(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Color Océano' }));
    expect(screen.getByTestId('stock')).toHaveTextContent('Agotado en Océano');
    for (const cta of screen.getAllByRole('button', { name: /Agotado/ })) expect(cta).toBeDisabled();
  });

  it('interacts with the gallery, colors, favorites, size guide and accordion', async () => {
    mockApi(baseRoutes());
    renderWithStore(<App />);
    const u = user();
    await u.click(await screen.findByRole('button', { name: 'Ver vista: Suela' }));
    expect(screen.getByRole('button', { name: 'Ver vista: Suela' })).toHaveAttribute('aria-pressed', 'true');
    await u.click(screen.getByRole('button', { name: 'Guardar en favoritos' }));
    expect(screen.getByRole('button', { name: 'Guardar en favoritos' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await u.click(screen.getByRole('button', { name: 'Guía de tallas' }));
    expect(screen.getByText('26,5 cm')).toBeInTheDocument();
    await u.click(screen.getByRole('button', { name: 'Envíos y cambios' }));
    expect(screen.getByText(/Envío estándar a toda Colombia por \$10.000/)).toBeInTheDocument();
    await u.click(screen.getByRole('button', { name: 'Color Océano' }));
    expect(screen.getByTestId('stock')).toHaveTextContent('7 unidades disponibles en Océano');
  });

  it('shows the processing screen while a payment is in flight', async () => {
    mockApi({ ...baseRoutes(), 'GET /transactions/tx-1': () => new Promise(() => {}) });
    renderWithStore(<App />, {
      checkout: { screen: 'processing', phase: 'paying', order: CART_ITEM, transaction: makeTransaction() },
    });
    expect(await screen.findByText('Procesando el pago con tu banco')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('No cierres ni recargues');
  });

  it('shows a generic error result and returns to the product', async () => {
    mockApi(baseRoutes());
    const { store } = renderWithStore(<App />, {
      cart: { item: CART_ITEM },
      checkout: {
        screen: 'result',
        order: CART_ITEM,
        outcome: { kind: 'error', message: 'Ya no quedan suficientes unidades de esta talla.' },
      },
    });
    expect(await screen.findByRole('heading', { name: 'No pudimos completar el pago' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Volver al producto' }));
    expect(store.getState().cart.item).not.toBeNull();
  });
});
