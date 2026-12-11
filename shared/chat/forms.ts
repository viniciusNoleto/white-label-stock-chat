export type OptionSource = 'units' | 'categories' | 'storages' | 'products' | 'items' | 'users';

type FieldBase = {
  name: string;
  required?: boolean;
  span?: 4 | 6 | 12;
  labelKey?: string;
};

export type FormField =
  | FieldBase & { type: 'text' | 'textarea'; max?: number; pattern?: string }
  | FieldBase & { type: 'password'; min?: number; max?: number }
  | FieldBase & { type: 'date' | 'color' }
  | FieldBase & { type: 'decimal'; positive?: boolean }
  | FieldBase & { type: 'integer'; min?: number; max?: number }
  | FieldBase & { type: 'switch' }
  | FieldBase & { type: 'enum'; enumName: string; options: string[] }
  | FieldBase & { type: 'ref'; source: OptionSource; multiple?: boolean; clearable?: boolean; filterBy?: { param: string; field: string } }
  | FieldBase & { type: 'repeater'; fields: FormField[]; min?: number };

export type FormSpec = {
  fields: FormField[];
  warningKey?: string;
};
