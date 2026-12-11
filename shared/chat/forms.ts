export type OptionSource = 'units' | 'categories' | 'storages' | 'products' | 'items' | 'users';

export type FieldRule = 'required' | 'integer' | 'positive' | 'min' | 'max' | 'pattern' | 'date' | 'minDate' | 'maxDate';

type FieldBase = {
  name: string;
  required?: boolean;
  span?: 4 | 6 | 8 | 12;
  labelKey?: string;
  descriptionKey?: string;
  lockedDescriptionKey?: string;
  placeholderKey?: string;
  messages?: Partial<Record<FieldRule, string>>;
  clientOnly?: boolean;
};

export type FormField =
  | FieldBase & { type: 'text' | 'textarea'; max?: number; pattern?: string }
  | FieldBase & { type: 'password'; min?: number; max?: number }
  | FieldBase & { type: 'date'; max?: 'today'; minField?: string; defaultToday?: boolean; clearable?: boolean }
  | FieldBase & { type: 'color'; defaultValue?: string; swatches?: string[] }
  | FieldBase & { type: 'decimal'; positive?: boolean; min?: number; atomicFrom?: string; atomicMax?: number; defaultValue?: number }
  | FieldBase & { type: 'integer'; min?: number; max?: number }
  | FieldBase & { type: 'switch'; defaultValue?: boolean; segmented?: { onKey: string; offKey: string; onDescriptionKey: string; offDescriptionKey: string } }
  | FieldBase & { type: 'enum'; enumName: string; options: string[]; defaultValue?: string }
  | FieldBase & { type: 'ref'; source: OptionSource; multiple?: boolean; clearable?: boolean; filterBy?: { param: string; field: string } }
  | FieldBase & { type: 'repeater'; fields: FormField[]; min?: number };

export type FormVariant = 'createItems' | 'adjustQuantity' | 'updateItem' | 'product' | 'package';

export type FormSpec = {
  fields: FormField[];
  variant?: FormVariant;
  submitKey?: string;
  submitIcon?: string;
};
