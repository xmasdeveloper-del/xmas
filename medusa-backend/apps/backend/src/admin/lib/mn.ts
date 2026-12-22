/**
 * The admin, in Mongolian that a Mongolian wrote.
 *
 * @medusajs/dashboard ships a complete `mn` locale, and for a long time this
 * file trusted it. It should not have. The translation is machine work, and it
 * shows in four distinct ways:
 *
 *   1. Mongolian does not pluralise a noun after a numeral. "5 хувилбарууд" is
 *      not a style choice, it is a grammatical error, and the stock locale
 *      makes it in 32 places — every `_other` form.
 *   2. Words are translated by dictionary, not by meaning. `create` became
 *      "Бий болгох" (to bring into existence — the language of a decree, not a
 *      button). `handle` became "Барих" (to grab hold of). `amount`, on money,
 *      became "Хэмжээ" (physical size). `clipboard` became "хавтаслалт",
 *      which is not a word.
 *   3. English plurals were carried across wholesale: Ангиллууд, Шошгууд,
 *      Тохиргоонууд, Минутууд. A Mongolian label stays singular.
 *   4. It speaks a different shop's vocabulary. This shop sells бараа to
 *      харилцагч; the stock locale says бүтээгдэхүүн and үйлчлүүлэгч, so the
 *      sidebar and the page under it disagreed about what things are called.
 *
 * `addResourceBundle(..., deep, overwrite)` merges this over the stock bundle,
 * so everything not named here is left as it was.
 */
export const mnOverrides: Record<string, any> = {
  login: {
    title: "X-MAS админд тавтай морил",
    hint: "Бүртгэлдээ нэвтэрч орно уу",
  },

  // Every button in the admin.
  actions: {
    create: "Үүсгэх",              // was "Бий болгох"
    duplicate: "Хуулбарлах",       // was "Олшруулах" (to multiply)
    revoke: "Хүчингүй болгох",     // was "Цуцлах", the same word as cancel
    continueEdit: "Үргэлжлүүлэн засах",
    showMore: "Цааш нь харах",
    hide: "Нуух",                  // was "Нууцлах" (to keep secret)
    addItems: "Бараа нэмэх",
    idCopiedToClipboard: "ID хуулагдлаа",
    cannotUndo: "Энэ үйлдлийг буцаах боломжгүй.",
    saveAsDraft: "Ноорогт хадгалах",
    viewDetails: "Дэлгэрэнгүй харах",
    forceConfirm: "Хүчээр баталгаажуулах",
  },

  general: {
    next: "Дараагийн",             // was "Дараах" (the following)
    success: "Амжилттай",          // was "Амжилт" (success, the noun)
    removed: "Хасагдсан",          // was "Устгагдсан", conflating remove and delete
    timeline: "Түүх",              // was "Цагийн шугам", translated letter by letter
    items_one: "{{count}} бараа",
    items_other: "{{count}} бараа",
    countSelected: "{{count}} сонгогдсон",
    countOfTotalSelected: "{{total}}-аас {{count}}-г сонгосон",
    plusCountMore: "+ бусад {{count}}",
    noRecordsFound: "Мэдээлэл олдсонгүй",   // was "Бичлэг олдсонгүй" (no recordings)
    noResultsTitle: "Олдсонгүй",
    noResultsMessage: "Хайлт эсвэл шүүлтээ өөрчилж үзнэ үү.",
    typeToConfirm: "Баталгаажуулахын тулд {val} гэж бичнэ үү:",
    areYouSure: "Итгэлтэй байна уу?",
  },

  // Form labels and table headers — the words read most often in the admin.
  fields: {
    amount: "Дүн",                 // money has a дүн, not a хэмжээ
    refundAmount: "Буцаах дүн",
    requiredQuantity: "Шаардагдах тоо",
    handle: "Хаягийн нэр",         // was "Барих"
    qty: "тоо",
    metadata: "Нэмэлт мэдээлэл",   // was "Мета өгөгдөл"
    availability: "Байгаа эсэх",
    discountable: "Хямдрал тооцох",
    totalRedemptions: "Нийт ашигласан",
    subtotal: "Барааны дүн",
    totalExclTax: "Татваргүй дүн",
    role: "Эрх",                   // matches the Баг page
    true: "Тийм",                  // was "Үнэн" / "Худал", which is about truth
    false: "Үгүй",
    created: "Үүсгэсэн огноо",
    createdAt: "Үүсгэсэн огноо",
    updatedAt: "Зассан огноо",
    revokedAt: "Хүчингүй болсон огноо",
    dateIssued: "Гаргасан огноо",  // the words were the wrong way round
    address2: "Байр, орц, тоот",
    fulfillment: "Илгээлт",        // was "Биелэлт"
    fulfillmentProvider: "Хүргэлтийн үйлчилгээ",
    fulfillmentProviders: "Хүргэлтийн үйлчилгээ",
    paymentProviders: "Төлбөрийн үйлчилгээ",
    providers: "Үйлчилгээ",
    provider: "Үйлчилгээ",
    customer: "Харилцагч",         // the shop's own word
    product: "Бараа",
    products: "Бараа",
    inventory: "Үлдэгдэл",
    manageInventory: "Үлдэгдэл хөтлөх",
    inventoryItem: "Барааны үлдэгдэл",
    inventoryItems: "Барааны үлдэгдэл",
    inventoryKit: "Иж бүрдэл",
    // A label is singular. The stock locale pluralised every one of these.
    categories: "Ангилал",
    tags: "Шошго",
    configurations: "Тохиргоо",
    conditions: "Нөхцөл",
    variants: "Хувилбар",
    orders: "Захиалга",
    countries: "Улс",
    years: "Жил",
    months: "Сар",
    days: "Өдөр",
    hours: "Цаг",
    minutes: "Минут",
    product_tags: "Барааны шошго",
    product_types: "Барааны төрөл",
    product_collections: "Барааны цуглуулга",
    customer_groups: "Харилцагчийн бүлэг",
  },

  filters: {
    addFilter: "Шүүлт нэмэх",
  },

  validation: {
    mustBeInt: "Бүтэн тоо оруулна уу.",
    mustBePositive: "Эерэг тоо оруулна уу.",
  },

  errors: {
    serverError: "Серверийн алдаа. Хэсэг хүлээгээд дахин оролдоно уу.",
    invalidCredentials: "И-мэйл эсвэл нууц үг буруу байна",
  },

  products: {
    domain: "Бараа",
    attributes: "Шинж чанар",      // was "Атрибутууд"
    editAttributes: "Шинж чанар засах",
    editOptions: "Сонголт засах",
    discountableHint: "Тэмдэглээгүй бол энэ бараанд хямдрал үйлчлэхгүй.",
    noSalesChannels: "Ямар ч сувгаар зарагдахгүй",
    variantCount_one: "{{count}} хувилбар",
    variantCount_other: "{{count}} хувилбар",
    deleteWarning: "{{title}} барааг устгах гэж байна. Энэ үйлдлийг буцаах боломжгүй.",
    deleteVariantWarning: "{{title}} хувилбарыг устгах гэж байна. Энэ үйлдлийг буцаах боломжгүй.",
    media: {
      deleteWarning_one: "{{count}} зураг устгах гэж байна. Энэ үйлдлийг буцаах боломжгүй.",
      deleteWarning_other: "{{count}} зураг устгах гэж байна. Энэ үйлдлийг буцаах боломжгүй.",
    },
  },

  categories: {
    products: {
      add: {
        successToast_one: "Ангилалд {{count}} бараа нэмэгдлээ.",
        successToast_other: "Ангилалд {{count}} бараа нэмэгдлээ.",
      },
      remove: {
        confirmation_one: "Ангиллаас {{count}} бараа хасах гэж байна. Энэ үйлдлийг буцаах боломжгүй.",
        confirmation_other: "Ангиллаас {{count}} бараа хасах гэж байна. Энэ үйлдлийг буцаах боломжгүй.",
        successToast_one: "Ангиллаас {{count}} бараа хасагдлаа.",
        successToast_other: "Ангиллаас {{count}} бараа хасагдлаа.",
      },
    },
  },

  orders: {
    activity: {
      showMoreActivities_one: "Дахин {{count}} үйлдэл харах",
      showMoreActivities_other: "Дахин {{count}} үйлдэл харах",
      events: {
        fulfillment: { items_one: "{{count}} бараа", items_other: "{{count}} бараа" },
        return: { items_one: "{{count}} бараа буцаагдсан", items_other: "{{count}} бараа буцаагдсан" },
      },
    },
  },

  metadata: {
    numberOfKeys_one: "{{count}} талбар",
    numberOfKeys_other: "{{count}} талбар",
  },

  json: {
    numberOfKeys_one: "{{count}} талбар",
    numberOfKeys_other: "{{count}} талбар",
  },

  dataGrid: {
    errors: {
      count_one: "{{count}} алдаа",
      count_other: "{{count}} алдаа",
    },
  },
};
