import {
  IDS,
  makeCustomer,
  makeDelivery,
  makeProduct,
  makeTransaction,
  makeVariant,
} from '../../../test-utils/fixtures';
import { PrismaService } from '../prisma/prisma.service';
import { PrismaCustomerRepository } from './prisma-customer.repository';
import { PrismaDeliveryRepository } from './prisma-delivery.repository';
import { PrismaProductRepository } from './prisma-product.repository';
import { PrismaTransactionRepository } from './prisma-transaction.repository';

const timestamps = { createdAt: new Date(), updatedAt: new Date() };
const variantRow = { ...makeVariant(), ...timestamps };
// Las filas de producto no tienen columna de stock: el stock de dominio es la suma de sus variantes.
const { stock: _stock, variants: _variants, ...productBase } = makeProduct();
const productRow = { ...productBase, ...timestamps, variants: [variantRow] };
const customerRow = { ...makeCustomer(), ...timestamps };
const deliveryRow = { ...makeDelivery(), ...timestamps };
const transactionRow = makeTransaction();

const delegate = () => ({
  findMany: jest.fn(),
  findUnique: jest.fn(),
  findUniqueOrThrow: jest.fn(),
  create: jest.fn(),
  upsert: jest.fn(),
  update: jest.fn(),
  updateMany: jest.fn(),
});

const createPrismaMock = () => {
  const client = {
    product: delegate(),
    productVariant: delegate(),
    customer: delegate(),
    transaction: delegate(),
    delivery: delegate(),
    $transaction: jest.fn(),
  };
  // Las transacciones interactivas ejecutan el callback con el mismo cliente mockeado.
  client.$transaction.mockImplementation((fn: (tx: typeof client) => unknown) => fn(client));
  return client;
};

type PrismaMock = ReturnType<typeof createPrismaMock>;
const asService = (mock: PrismaMock) => mock as unknown as PrismaService;

describe('Prisma repositories', () => {
  let prisma: PrismaMock;

  beforeEach(() => {
    prisma = createPrismaMock();
  });

  describe('PrismaProductRepository', () => {
    it('lists products mapped to the domain', async () => {
      prisma.product.findMany.mockResolvedValue([productRow]);
      const result = await new PrismaProductRepository(asService(prisma)).findAll();
      expect(result._unsafeUnwrap()).toEqual([makeProduct()]);
    });

    it('finds by id or returns null', async () => {
      const repo = new PrismaProductRepository(asService(prisma));
      prisma.product.findUnique.mockResolvedValueOnce(productRow).mockResolvedValueOnce(null);
      expect((await repo.findById(IDS.product))._unsafeUnwrap()).toEqual(makeProduct());
      expect((await repo.findById('x'))._unsafeUnwrap()).toBeNull();
    });

    it('sums the stock of every variant', async () => {
      prisma.product.findUnique.mockResolvedValue({
        ...productRow,
        variants: [
          variantRow,
          { ...variantRow, id: 'v2', size: '42', stock: 4 },
          { ...variantRow, id: 'v3', size: '44', stock: 0 },
        ],
      });
      const product = (
        await new PrismaProductRepository(asService(prisma)).findById(IDS.product)
      )._unsafeUnwrap();
      expect(product?.stock).toBe(14);
      expect(product?.variants.map((v) => v.size)).toEqual(['41', '42', '44']);
    });

    it('finds a variant by id or returns null', async () => {
      const repo = new PrismaProductRepository(asService(prisma));
      prisma.productVariant.findUnique.mockResolvedValueOnce(variantRow).mockResolvedValueOnce(null);
      expect((await repo.findVariantById(IDS.variant))._unsafeUnwrap()).toEqual(makeVariant());
      expect((await repo.findVariantById('x'))._unsafeUnwrap()).toBeNull();
    });

    it('maps database failures to PERSISTENCE_ERROR', async () => {
      prisma.product.findMany.mockRejectedValue(new Error('db down'));
      const result = await new PrismaProductRepository(asService(prisma)).findAll();
      expect(result._unsafeUnwrapErr().code).toBe('PERSISTENCE_ERROR');
    });
  });

  describe('PrismaCustomerRepository', () => {
    it('upserts by email refreshing contact data', async () => {
      prisma.customer.upsert.mockResolvedValue(customerRow);
      const data = { email: 'jane@example.com', fullName: 'Jane Doe', phoneNumber: '+573001234567' };

      const result = await new PrismaCustomerRepository(asService(prisma)).upsertByEmail(data);

      expect(result._unsafeUnwrap()).toEqual(makeCustomer());
      expect(prisma.customer.upsert).toHaveBeenCalledWith({
        where: { email: data.email },
        create: data,
        update: { fullName: data.fullName, phoneNumber: data.phoneNumber },
      });
    });

    it('finds by id', async () => {
      prisma.customer.findUnique.mockResolvedValue(null);
      const result = await new PrismaCustomerRepository(asService(prisma)).findById('x');
      expect(result._unsafeUnwrap()).toBeNull();
    });
  });

  describe('PrismaDeliveryRepository', () => {
    it('finds by id and by transaction id', async () => {
      const repo = new PrismaDeliveryRepository(asService(prisma));
      prisma.delivery.findUnique.mockResolvedValue(deliveryRow);

      expect((await repo.findById(IDS.delivery))._unsafeUnwrap()).toEqual(makeDelivery());
      expect((await repo.findByTransactionId(IDS.transaction))._unsafeUnwrap()).toEqual(makeDelivery());
      expect(prisma.delivery.findUnique).toHaveBeenLastCalledWith({
        where: { transactionId: IDS.transaction },
      });
    });
  });

  describe('PrismaTransactionRepository', () => {
    const info = {
      providerTransactionId: 'prov-123',
      statusMessage: null,
      cardBrand: 'VISA',
      cardLastFour: '4242',
    };
    let repo: PrismaTransactionRepository;

    beforeEach(() => {
      repo = new PrismaTransactionRepository(asService(prisma));
    });

    it('creates a PENDING transaction with a nested delivery', async () => {
      prisma.transaction.create.mockResolvedValue({ ...transactionRow, delivery: deliveryRow });
      const { recipientName, addressLine1, addressLine2, city, region, postalCode, country, phoneNumber } =
        makeDelivery();

      const result = await repo.createPending({
        reference: 'CHK-TEST-0001',
        productId: IDS.product,
        variantId: IDS.variant,
        customerId: IDS.customer,
        quantity: 1,
        amounts: {
          productAmountInCents: 10000000,
          baseFeeInCents: 300000,
          deliveryFeeInCents: 1000000,
          totalInCents: 11300000,
          currency: 'COP',
        },
        delivery: {
          recipientName,
          addressLine1,
          addressLine2,
          city,
          region,
          postalCode,
          country,
          phoneNumber,
        },
      });

      expect(result._unsafeUnwrap()).toEqual({ transaction: makeTransaction(), delivery: makeDelivery() });
      const args = prisma.transaction.create.mock.calls[0][0];
      expect(args.data).toMatchObject({ status: 'PENDING', totalInCents: 11300000 });
      expect(args.data).toMatchObject({ variantId: IDS.variant });
      expect(args.data.delivery.create).toMatchObject({
        customerId: IDS.customer,
        variantId: IDS.variant,
        quantity: 1,
        city: 'Medellín',
      });
    });

    it('finds by id', async () => {
      prisma.transaction.findUnique.mockResolvedValue(transactionRow);
      expect((await repo.findById(IDS.transaction))._unsafeUnwrap()).toEqual(makeTransaction());
    });

    describe('attachProviderPayment', () => {
      it('links the payment only while PENDING and unlinked', async () => {
        prisma.transaction.updateMany.mockResolvedValue({ count: 1 });
        prisma.transaction.findUniqueOrThrow.mockResolvedValue({ ...transactionRow, ...info });

        const result = await repo.attachProviderPayment(IDS.transaction, info);

        expect(result._unsafeUnwrap().providerTransactionId).toBe('prov-123');
        expect(prisma.transaction.updateMany).toHaveBeenCalledWith({
          where: { id: IDS.transaction, status: 'PENDING', providerTransactionId: null },
          data: info,
        });
      });

      it('fails with INVALID_STATE if already linked', async () => {
        prisma.transaction.updateMany.mockResolvedValue({ count: 0 });
        const result = await repo.attachProviderPayment(IDS.transaction, info);
        expect(result._unsafeUnwrapErr().code).toBe('INVALID_STATE');
      });
    });

    describe('settleApproved', () => {
      beforeEach(() => {
        prisma.transaction.findUnique.mockResolvedValue(transactionRow);
        prisma.transaction.updateMany.mockResolvedValue({ count: 1 });
        prisma.productVariant.updateMany.mockResolvedValue({ count: 1 });
        prisma.delivery.update.mockResolvedValue(deliveryRow);
        prisma.transaction.findUniqueOrThrow.mockResolvedValue({ ...transactionRow, status: 'APPROVED' });
      });

      it('approves, decrements the variant stock atomically and assigns the delivery', async () => {
        const result = await repo.settleApproved(IDS.transaction, info);

        expect(result._unsafeUnwrap().status).toBe('APPROVED');
        expect(prisma.productVariant.updateMany).toHaveBeenCalledWith({
          where: { id: IDS.variant, stock: { gte: 1 } },
          data: { stock: { decrement: 1 } },
        });
        expect(prisma.delivery.update).toHaveBeenCalledWith({
          where: { transactionId: IDS.transaction },
          data: { status: 'ASSIGNED' },
        });
      });

      it('fails with INVALID_STATE when the transaction is not PENDING', async () => {
        prisma.transaction.findUnique.mockResolvedValue({ ...transactionRow, status: 'DECLINED' });
        expect((await repo.settleApproved(IDS.transaction, info))._unsafeUnwrapErr().code).toBe(
          'INVALID_STATE',
        );
      });

      it('fails with INVALID_STATE when the transaction does not exist', async () => {
        prisma.transaction.findUnique.mockResolvedValue(null);
        expect((await repo.settleApproved(IDS.transaction, info))._unsafeUnwrapErr().code).toBe(
          'INVALID_STATE',
        );
      });

      it('fails with INVALID_STATE when a concurrent request settled it first', async () => {
        prisma.transaction.updateMany.mockResolvedValue({ count: 0 });
        expect((await repo.settleApproved(IDS.transaction, info))._unsafeUnwrapErr().code).toBe(
          'INVALID_STATE',
        );
        expect(prisma.productVariant.updateMany).not.toHaveBeenCalled();
      });

      it('rolls back with INSUFFICIENT_STOCK when stock ran out', async () => {
        prisma.productVariant.updateMany.mockResolvedValue({ count: 0 });
        prisma.productVariant.findUnique.mockResolvedValue({ ...variantRow, stock: 0 });

        const result = await repo.settleApproved(IDS.transaction, info);

        expect(result._unsafeUnwrapErr()).toMatchObject({
          code: 'INSUFFICIENT_STOCK',
          details: { variantId: IDS.variant, available: 0 },
        });
        expect(prisma.delivery.update).not.toHaveBeenCalled();
      });

      it('reports 0 available stock if the variant vanished', async () => {
        prisma.productVariant.updateMany.mockResolvedValue({ count: 0 });
        prisma.productVariant.findUnique.mockResolvedValue(null);
        const result = await repo.settleApproved(IDS.transaction, info);
        expect(result._unsafeUnwrapErr().details).toMatchObject({ available: 0 });
      });
    });

    describe('settleRejected', () => {
      it('sets the rejected status and cancels the delivery', async () => {
        prisma.transaction.updateMany.mockResolvedValue({ count: 1 });
        prisma.delivery.update.mockResolvedValue(deliveryRow);
        prisma.transaction.findUniqueOrThrow.mockResolvedValue({ ...transactionRow, status: 'DECLINED' });

        const result = await repo.settleRejected(IDS.transaction, 'DECLINED', info);

        expect(result._unsafeUnwrap().status).toBe('DECLINED');
        expect(prisma.transaction.updateMany).toHaveBeenCalledWith({
          where: { id: IDS.transaction, status: 'PENDING' },
          data: { ...info, status: 'DECLINED' },
        });
        expect(prisma.delivery.update).toHaveBeenCalledWith({
          where: { transactionId: IDS.transaction },
          data: { status: 'CANCELLED' },
        });
      });

      it('fails with INVALID_STATE when not PENDING', async () => {
        prisma.transaction.updateMany.mockResolvedValue({ count: 0 });
        expect((await repo.settleRejected(IDS.transaction, 'ERROR', {}))._unsafeUnwrapErr().code).toBe(
          'INVALID_STATE',
        );
      });
    });
  });
});
