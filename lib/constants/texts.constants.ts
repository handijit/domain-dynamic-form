// Every sentence a user reads, in Turkish, in one place. A program passes `texts` to replace any
// of them; `{name}` marks a value filled in.

const DYNAMIC_FORM_TEXTS = {
  common: {
    versionRequired:
      "Kaydın sürüm bilgisi eksik. Kaydı yeniden açıp tekrar kaydedin.",
    invalid: "Bu değer geçersiz.",
    listSeparator: ", ",
  },
  templates: {
    codeRequired: "Formun kodunu yazın.",
    codeTooLong: "Form kodu en çok {max} karakter olabilir.",
    codeTaken: "Bu kod başka bir formda kullanılıyor. Başka bir kod yazın.",
    nameRequired: "Formun adını yazın.",
    nameTooLong: "Form adı en çok {max} karakter olabilir.",
    kindInvalid:
      "Form türü küçük harfle başlayan; küçük harf, rakam ve alt çizgiden oluşan bir kod olmalı (en çok {max} karakter).",
    targetTypeInvalid:
      "Formun ilgili olduğu kayıt türü “paket.varlık” biçiminde olmalı (ör. asset.object).",
    ownerKindInvalid:
      "Bağlı kayıt türü (ör. iş emri türü) küçük harfle başlayan; küçük harf, rakam ve alt çizgiden oluşan bir kod olmalı (en çok {max} karakter).",
    targetKindInvalid:
      "Nesne türü küçük harfle başlayan; küçük harf, rakam ve alt çizgiden oluşan bir kod olmalı (en çok {max} karakter).",
    effectiveFromInvalid: "Yürürlük günü geçerli bir tarih olmalı.",
    noRevisionInForce:
      "“{template}” formunun {day} gününde yürürlükte bir sürümü yok. Formu yayımlayın ya da yürürlük gününü değiştirin.",
    descriptionTooLong: "Açıklama en çok {max} karakter olabilir.",
    statusInvalid: "Formun durumu etkin ya da pasif olmalı.",
    fieldsRequired: "Forma en az bir alan ekleyin.",
    tooManyFields: "Bir formda en çok {max} alan olabilir.",
    notFound:
      "Form bulunamadı; silinmiş olabilir. Listeyi yenileyip yeniden seçin.",
    passive:
      "Bu form pasif; yeni yanıt alınmaz. Formu etkinleştirin ya da başka bir form seçin.",
    revisionNotFound:
      "Form sürümü bulunamadı. Listeyi yenileyip yeniden seçin.",
    unreadable:
      "Bu form sürümü programın bu sürümünde okunamıyor. Programı güncelleyin.",
    saveFailed: "Form kaydedilemedi. İşaretli alanları düzeltin.",
  },
  fields: {
    invalid: "Alan tanımı geçersiz.",
    kindInvalid: "Alan türü tanınmıyor. Listeden bir tür seçin.",
    codeInvalid:
      "Alan kodu küçük harfle başlamalı; küçük harf, rakam ve alt çizgiden oluşmalı (en çok {max} karakter).",
    codeDuplicate:
      "“{code}” kodu bu formda birden çok alanda var. Her alana ayrı kod verin.",
    labelRequired: "Alanın etiketini yazın.",
    labelTooLong: "Alan etiketi en çok {max} karakter olabilir.",
    sectionTooLong: "Bölüm adı en çok {max} karakter olabilir.",
    helpTooLong: "Yardım metni en çok {max} karakter olabilir.",
    unitTooLong: "Birim en çok {max} karakter olabilir.",
    flagInvalid: "Bu seçim açık ya da kapalı olmalı.",
    optionsTooFew: "Seçim alanına en az iki seçenek ekleyin.",
    optionsTooMany: "Bir seçim alanında en çok {max} seçenek olabilir.",
    optionCodeInvalid:
      "Seçenek kodu küçük harfle başlamalı; küçük harf, rakam ve alt çizgiden oluşmalı (en çok {max} karakter).",
    optionCodeDuplicate: "“{code}” seçeneği bu alanda birden çok kez var.",
    optionLabelRequired: "Seçeneğin etiketini yazın.",
    decimalsInvalid: "Ondalık hane sayısı 0 ile {max} arasında olmalı.",
    limitInvalid: "Sınır geçerli bir sayı olmalı.",
    limitPrecision: "Sınır en çok {decimals} ondalık hane alabilir.",
    rangeReversed: "En küçük değer en büyük değerden büyük olamaz.",
    bandRequired:
      "Ölçüm alanına alt ya da üst normal sınırından en az birini yazın.",
    bandReversed: "Alt normal sınır üst normal sınırdan büyük olamaz.",
    bandOutside:
      "Normal sınırlar alanın en küçük ve en büyük değeri arasında olmalı.",
    scaleInvalid:
      "Ölçeğin uçları tam sayı olmalı, küçük uç büyük uçtan küçük olmalı ve aralarında en çok {span} adım olmalı.",
    scaleNormalInvalid: "Normal başlangıcı ölçeğin içinde bir tam sayı olmalı.",
    scaleLabelTooLong: "Ölçek ucunun adı en çok {max} karakter olabilir.",
    textLengthInvalid:
      "En uzun metin 1 ile {max} karakter arasında bir tam sayı olmalı.",
    photoCountInvalid:
      "Fotoğraf sayısı 1 ile {max} arasında bir tam sayı olmalı.",
    columnsRequired: "Tabloya en az bir sütun ekleyin.",
    tooManyColumns: "Bir tabloda en çok {max} sütun olabilir.",
    columnKindInvalid:
      "Tablo sütunu evet/hayır, seçim, sayı, ölçüm, ölçek ya da metin olabilir.",
    columnCodeDuplicate:
      "“{code}” kodu bu tabloda birden çok sütunda var. Her sütuna ayrı kod verin.",
    rowCountInvalid: "Satır sayısı 1 ile {max} arasında bir tam sayı olmalı.",
  },
  answers: {
    unknownField: "“{code}” bu formda bir alan değil.",
    yesNo: "“{label}” için evet ya da hayır seçin.",
    choiceUnknown: "“{label}” için listedeki seçeneklerden birini seçin.",
    choiceSingle: "“{label}” için yalnız bir seçenek seçilebilir.",
    choiceDuplicate: "“{label}” için bir seçenek bir kez seçilir.",
    number: "“{label}” için bir sayı yazın.",
    precision: "“{label}” en çok {decimals} ondalık hane alır.",
    belowMin: "“{label}” en az {min} olabilir.",
    aboveMax: "“{label}” en çok {max} olabilir.",
    scale: "“{label}” için {min} ile {max} arasında bir tam sayı seçin.",
    text: "“{label}” için metin yazın.",
    textTooLong: "“{label}” en çok {max} karakter olabilir.",
    photos:
      "“{label}” için fotoğraflar, her biri en çok {max} karakterlik ve birbirinden farklı başvurular olmalı.",
    tooManyPhotos: "“{label}” için en çok {max} fotoğraf eklenebilir.",
    signature:
      "“{label}” için imzanın görüntüsü, imzalayanın adı ve imza anı gerekir.",
    table: "“{label}” satırlardan oluşan bir liste olmalı.",
    tooManyRows: "“{label}” için en çok {max} satır girilebilir.",
    unknownColumn: "“{code}” bu tabloda bir sütun değil.",
    row: "{row}. satır: {message}",
    noteInvalid: "Not en çok {max} karakterlik bir metin olabilir.",
    noteWithoutAnswer:
      "Not, yanıtı olan bir alana yazılır. Önce “{label}” alanını doldurun.",
    required: "“{label}” doldurulmadan form tamamlanamaz.",
  },
  responses: {
    notFound:
      "Form yanıtı bulunamadı; silinmiş olabilir. Listeyi yenileyip yeniden açın.",
    revisionChange:
      "Bir yanıtın form sürümü değiştirilemez. Yeni sürümle doldurmak için yeni yanıt açın.",
    completed:
      "Tamamlanmış form değiştirilemez. Değiştirmek için önce formu yeniden açın.",
    alreadyCompleted: "Form zaten tamamlanmış.",
    notCompleted: "Form zaten açık; yeniden açılacak bir şey yok.",
    removeCompleted:
      "Tamamlanmış form silinemez. Silmek için önce formu yeniden açın.",
    ownerInvalid: "Yanıtın bağlı olduğu kayıt geçersiz.",
    targetInvalid: "Yanıtın ilgili olduğu kayıt geçersiz.",
    targetTypeMismatch: "Bu form yalnız “{type}” kayıtları için doldurulur.",
    filledAtInvalid: "Doldurma anı geçersiz.",
    filledByInvalid: "Dolduranın kimliği geçersiz.",
    dayInvalid: "Gün geçerli bir tarih olmalı.",
    saveFailed: "Form yanıtı kaydedilemedi. İşaretli alanları düzeltin.",
    incomplete: "“{template}” formunda boş zorunlu alan var: {fields}.",
    missingForm: "“{template}” formu doldurulmamış.",
    notCompletedForm: "“{template}” formu tamamlanmamış.",
    limitInvalid: "Liste sınırı 1 ile {max} arasında bir tam sayı olmalı.",
    offsetInvalid: "Listenin başlangıcı 0 ya da büyük bir tam sayı olmalı.",
    prefillTemplate:
      "Yanıtlar yalnız aynı formun önceki bir yanıtından alınabilir.",
    prefillTarget:
      "Yanıtlar yalnız aynı kayıt için doldurulmuş bir formdan alınabilir.",
  },
  display: {
    yes: "Evet",
    no: "Hayır",
    empty: "–",
    rowSeparator: "; ",
  },
  fill: {
    required: "Bu alanı doldurun.",
    unreadable: "Geçerli bir sayı yazın.",
    choose: "Seçin",
    search: "Ara",
    noMatch: "Seçenek bulunamadı.",
    clear: "Seçimi kaldır",
    normal: "Normal: {value}",
    previous: "Önceki: {value}",
    changed: "Değişti",
    lastResponse: "Son yanıt: {date}",
    usePrevious: "Aynısını kullan",
    carried:
      "{date} tarihli yanıtlar getirildi. Değiştirdiğiniz alanlar işaretlenir.",
    skipped: "Getirilmeyen alanlar: {fields}.",
    undoPrevious: "Geri al",
    addRow: "Satır ekle",
    removeRow: "{row}. satırı sil",
    rowActions: "Satır işlemi",
    cell: "{column}, {row}. satır",
    noRows: "Henüz satır yok.",
    rowsFull: "En çok {max} satır girilebilir.",
    rowAdded: "Eklendi: {row}",
    rowRemoved: "Çıkarıldı: {row}",
    rowChanged: "Değişti: {row} ({cells})",
    cellChanged: "{column}: {previous} → {current}",
    photoUnavailable: "Fotoğraf bu ekranda eklenemez.",
    signatureUnavailable: "İmza bu ekranda alınamaz.",
    save: "Kaydet",
    saveFailed: "Form kaydedilemedi. Yeniden deneyin.",
  },
  editor: {
    title: "Sorular",
    add: "Soru ekle",
    empty: "Henüz soru yok.",
    label: "Soru",
    labelRequired: "Soruyu yazın.",
    kind: "Yanıt türü",
    kindText: "Yazı",
    kindYesNo: "Evet / hayır",
    kindChoice: "Seçenekler",
    kindNumber: "Sayı",
    kindMeasurement: "Ölçüm (olağan aralığıyla)",
    kindScale: "Puan ölçeği",
    kindTable: "Tablo",
    kindPhoto: "Fotoğraf",
    kindSignature: "İmza",
    section: "Bölüm",
    sectionHint: "Aynı bölümdeki sorular bir başlık altında durur.",
    help: "Açıklama",
    options: "Seçenekler",
    optionsFew: "En az iki seçenek yazın.",
    columns: "Sütunlar",
    columnsFew: "En az bir sütun yazın.",
    linesHint: "Her satıra bir tane yazın.",
    unit: "Birim",
    unitHint: "kg, cm, mmHg",
    decimals: "Ondalık basamak",
    lower: "Olağan en az",
    upper: "Olağan en çok",
    boundRequired: "Olağan aralığın en az bir ucunu yazın.",
    from: "Başı",
    to: "Sonu",
    toInvalid: "Ölçeğin sonu başından büyük olmalı.",
    fromLabel: "Başının anlamı",
    toLabel: "Sonunun anlamı",
    fromLabelHint: "Hiç",
    toLabelHint: "Çok",
    normal: "Olağan yanıt",
    noNormal: "Yok",
    required: "Yanıtsız bırakılamaz",
    multiple: "Birden çok seçilebilir",
    requiredMark: "{label} (zorunlu)",
    actions: "İşlemler",
    up: "Yukarı",
    down: "Aşağı",
    drop: "Çıkar",
    dropTitle: "“{label}” çıkarılsın mı?",
    dropBody: "Önceden doldurulan formlarda yanıtı kalır.",
  },
  view: {
    outOfNormal: "Normal dışı",
    note: "Not: {note}",
    photos: "{count} fotoğraf",
    signed: "{signer}, {date}",
    noAnswers: "Bu formda yanıt yok.",
    comparison: "Yanıtların karşılaştırması",
  },
  record: {
    code: "Kod",
    name: "Ad",
    kind: "Tür",
    revisionNo: "Sürüm",
    effectiveFrom: "Yürürlük",
  },
  operations: {
    fieldsSaved: "Form alanları değişti",
    started: "Form açıldı",
    answered: "Form yanıtlandı",
    tooManyFields: "Bu türde bir form en çok {max} alan alır.",
    noTemplate: "Bu kayıt için uygun form şablonu yok.",
  },
} as const;

/** The module's sentences. */
type DynamicFormTexts = {
  readonly [Group in keyof typeof DYNAMIC_FORM_TEXTS]: {
    readonly [Key in keyof (typeof DYNAMIC_FORM_TEXTS)[Group]]: string;
  };
};

/** Any of the sentences replaced, group by group. */
type DynamicFormTextOverrides = {
  readonly [Group in keyof DynamicFormTexts]?: Partial<DynamicFormTexts[Group]>;
};

export { DYNAMIC_FORM_TEXTS };
export type { DynamicFormTextOverrides, DynamicFormTexts };
