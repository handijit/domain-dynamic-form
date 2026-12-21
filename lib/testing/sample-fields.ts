import type { Qty4 } from "@handijitcom/decimal";

import type { FieldInput } from "@handijitcom/domain-dynamic-form";

/**
 * One field of each type that is no table (`sampleTable`), as a program's tests fill them: a yes/no with its normal, a single
 * choice with one normal option, a number, a measurement with its band, a scale, a text, photos
 * and a signature. Required: the yes/no, the number and the signature.
 */
const sampleFields = (): FieldInput[] => [
  {
    kind: "yes_no",
    code: "brake_noise",
    label: "Fren sesi var mı?",
    section: "Ön kontrol",
    required: true,
    normal: false,
  },
  {
    kind: "choice",
    code: "tyres",
    label: "Lastikler",
    section: "Ön kontrol",
    options: [
      { code: "ok", label: "Uygun", normal: true },
      { code: "worn", label: "Aşınmış" },
      { code: "flat", label: "İnik" },
    ],
  },
  {
    kind: "number",
    code: "odometer",
    label: "Kilometre",
    unit: "km",
    required: true,
    min: 0 as Qty4,
  },
  {
    kind: "measurement",
    code: "tyre_pressure",
    label: "Lastik basıncı",
    unit: "bar",
    decimals: 1,
    lower: 20_000 as Qty4,
    upper: 26_000 as Qty4,
  },
  {
    kind: "scale",
    code: "fuel",
    label: "Yakıt seviyesi",
    min: 0,
    max: 4,
    minLabel: "Boş",
    maxLabel: "Dolu",
  },
  {
    kind: "text",
    code: "complaint",
    label: "Şikâyet",
    multiline: true,
  },
  { kind: "photo", code: "photos", label: "Fotoğraflar", maxCount: 4 },
  {
    kind: "signature",
    code: "signature",
    label: "Müşteri imzası",
    required: true,
  },
];

export default sampleFields;
