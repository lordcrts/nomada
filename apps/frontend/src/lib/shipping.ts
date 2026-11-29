export interface ShippingForm {
  readonly fullName: string;
  readonly phone: string;
  readonly email: string;
  readonly region: string;
  readonly city: string;
  readonly address: string;
  readonly addressExtra: string;
}

export type ShippingErrors = Partial<Record<keyof ShippingForm, string>>;

export const EMPTY_SHIPPING: ShippingForm = {
  fullName: '',
  phone: '',
  email: '',
  region: '',
  city: '',
  address: '',
  addressExtra: '',
};

export const DEMO_SHIPPING: ShippingForm = {
  fullName: 'Laura Gómez',
  phone: '3001234567',
  email: 'laura@correo.co',
  region: 'Tolima',
  city: 'Ibagué',
  address: 'Cra. 5 #37-21',
  addressExtra: 'Apto 402',
};

export const REGIONS = [
  'Antioquia',
  'Atlántico',
  'Bogotá D.C.',
  'Cundinamarca',
  'Huila',
  'Risaralda',
  'Santander',
  'Tolima',
  'Valle del Cauca',
] as const;

const NAME = /^[\p{L}][\p{L} .'-]*$/u;

export const validateShipping = (form: ShippingForm): ShippingErrors => {
  const errors: ShippingErrors = {};
  const name = form.fullName.trim();
  if (name.length < 3 || !NAME.test(name)) errors.fullName = 'Escribe tu nombre completo.';
  if (!/^3\d{9}$/.test(form.phone)) errors.phone = 'Ingresa un celular de 10 dígitos que empiece por 3.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim()))
    errors.email = 'Revisa tu correo, parece incompleto.';
  if (!form.region) errors.region = 'Elige un departamento.';
  if (form.city.trim().length < 2) errors.city = 'Escribe tu ciudad.';
  if (form.address.trim().length < 5) errors.address = 'Escribe la dirección de entrega.';
  return errors;
};

export const formatPhone = (raw: string): string => raw.replace(/\D/g, '').slice(0, 10);

/** "3001234567" -> "300 123 4567" */
export const prettyPhone = (phone: string): string =>
  phone.replace(/(\d{3})(\d{3})(\d{0,4})/, '$1 $2 $3').trim();
