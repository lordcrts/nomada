import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';

interface BaseProps {
  readonly id: string;
  readonly label: string;
  readonly error?: string;
  readonly end?: ReactNode;
  readonly className?: string;
}

type TextFieldProps = BaseProps & Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'className'>;

/** Input con label flotante (solo CSS: :focus / :not(:placeholder-shown)). */
export const TextField = ({ id, label, error, end, className = '', ...input }: TextFieldProps) => (
  <div className={`nm-field ${error ? 'err' : ''} ${className}`}>
    <input
      id={id}
      placeholder=" "
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${id}-err` : undefined}
      {...input}
    />
    <label htmlFor={id}>{label}</label>
    {end ? <span className="nm-field-end">{end}</span> : null}
    {error ? (
      <p id={`${id}-err`} className="nm-errmsg">
        {error}
      </p>
    ) : null}
  </div>
);

type SelectFieldProps = BaseProps &
  Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id' | 'className'> & { readonly children: ReactNode };

export const SelectField = ({ id, label, error, className = '', children, ...select }: SelectFieldProps) => (
  <div className={`nm-field ${error ? 'err' : ''} ${className}`}>
    <select
      id={id}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${id}-err` : undefined}
      {...select}
    >
      {children}
    </select>
    <label htmlFor={id} className="nm-up">
      {label}
    </label>
    <span className="nm-field-end">
      <svg className="nm-ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 9l6 6 6-6" />
      </svg>
    </span>
    {error ? (
      <p id={`${id}-err`} className="nm-errmsg">
        {error}
      </p>
    ) : null}
  </div>
);
