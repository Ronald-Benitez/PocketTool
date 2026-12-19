import type { MessageShape } from './types';

export const catalogsEn = {
    "paymentMethods": {
        "header": "Manage Payment Methods",
        "methodName": "Name",
        "addMethod": "Add a payment method",
        "updateMethod": "Update a payment method",
        "delete": "Delete",
        "edit": "Edit",
        "closingDate": "Closing date",
        "paidDate": "Payment date",
        "error": {
            "emptyFields": "Please enter all fields."
        },
        "type": {
            "label": "Type",
            "credit": "Credit",
            "debit": "Debit"
        },
        "creditCard": "Credit card",
        "creditCardToggle": "Is this a credit card?",
        "creditLimit": "Credit limit",
        "cardBrand": "Card network",
        "cardStyle": "Card finish",
        "cardColor": "Card color",
        "cardLast4": "Last 4 digits",
        "cardHolder": "Card holder",
        "cardIssuer": "Issuer / bank",
        "limitShort": "Limit",
        "availableShort": "Avail.",
        "closingShort": "Close",
        "paymentShort": "Due",
        "visualKind": "Representation",
        "visual": {
            "credit_card": "Credit card",
            "debit_card": "Debit card",
            "cash": "Cash",
            "piggy_bank": "Piggy bank",
            "transfer": "Bank transfer",
            "wallet": "Wallet",
            "gift_card": "Gift card",
            "other": "Other"
        },
        "brands": {
            "visa": "Visa",
            "mastercard": "Mastercard",
            "amex": "American Express",
            "discover": "Discover",
            "diners": "Diners Club",
            "jcb": "JCB",
            "unionpay": "UnionPay",
            "other": "Other"
        },
        "styles": {
            "matte": "Matte",
            "metallic": "Metallic",
            "gradient": "Gradient",
            "transparent": "Transparent"
        }
    },
    "categories": {
        "header": "Manage Categories",
        "categoryName": "Name",
        "addCategory": "Add Category",
        "updateCategory": "Update Category",
        "delete": "Delete",
        "edit": "Edit",
        "preview": "Preview",
        "previewEmpty": "No name yet",
        "iconKind": "Icon source",
        "iconKinds": {
            "none": "No icon",
            "preset": "Preset",
            "emoji": "Emoji",
            "image": "Image"
        },
        "iconColor": "Icon color",
        "iconGroups": {
            "food": "Food",
            "transport": "Transport",
            "home": "Home",
            "health": "Health",
            "leisure": "Leisure",
            "services": "Services",
            "money": "Money",
            "other": "Other"
        },
        "pickImage": "Gallery",
        "takePhoto": "Camera",
        "removeIcon": "Remove",
        "imageHint": "JPG, PNG or WEBP · max 1 MB · 1:1 crop.",
        "imagePermission": "Allow camera or gallery access to choose an image.",
        "imageTooLarge": "The image is larger than 1 MB. Choose another one.",
        "imageMissing": "The saved image is missing; the letter is shown instead.",
        "imageRequired": "Choose an image for this icon.",
        "imageSaveError": "The image could not be saved. Try again.",
        "emojiHint": "Up to 4 characters; the badge shows it centered.",
        "emojiInvalid": "Use an emoji of 1 to 4 characters.",
        "presetRequired": "Choose a preset icon.",
        "error": {
            "emptyFields": "Please enter all fields."
        }
    },
    "recordTypes": {
        "name": "Name",
        "effect": "Effect",
        "color": "Color"
    },
    "paymentTypes": {
        "name": "Name",
        "color": "Color"
    },
    "pickers": {
        "month": "Select month"
    }
} as const;

export const catalogsEs: MessageShape<typeof catalogsEn> = {
    "paymentMethods": {
        "header": "Administrar Métodos de Pago",
        "methodName": "Nombre",
        "addMethod": "Agregar Método de Pago",
        "updateMethod": "Actualizar Método de Pago",
        "delete": "Eliminar",
        "edit": "Editar",
        "closingDate": "Día de corte",
        "error": {
            "emptyFields": "Por favor, completa todos los campos."
        },
        "type": {
            "label": "Tipo",
            "credit": "Crédito",
            "debit": "Débito"
        },
        "paidDate": "Fecha de pago",
        "creditCard": "Tarjeta de crédito",
        "creditCardToggle": "¿Es tarjeta de crédito?",
        "creditLimit": "Límite de crédito",
        "cardBrand": "Red de la tarjeta",
        "cardStyle": "Acabado",
        "cardColor": "Color de la tarjeta",
        "cardLast4": "Últimos 4 dígitos",
        "cardHolder": "Titular",
        "cardIssuer": "Emisor / banco",
        "limitShort": "Límite",
        "availableShort": "Disp.",
        "closingShort": "Corte",
        "paymentShort": "Pago",
        "visualKind": "Representación",
        "visual": {
            "credit_card": "Tarjeta de crédito",
            "debit_card": "Tarjeta de débito",
            "cash": "Efectivo",
            "piggy_bank": "Cerdito de ahorros",
            "transfer": "Transferencia",
            "wallet": "Billetera",
            "gift_card": "Tarjeta de regalo",
            "other": "Otro"
        },
        "brands": {
            "visa": "Visa",
            "mastercard": "Mastercard",
            "amex": "American Express",
            "discover": "Discover",
            "diners": "Diners Club",
            "jcb": "JCB",
            "unionpay": "UnionPay",
            "other": "Otra"
        },
        "styles": {
            "matte": "Mate",
            "metallic": "Metálico",
            "gradient": "Degradado",
            "transparent": "Transparente"
        }
    },
    "categories": {
        "header": "Administrar Categorías",
        "categoryName": "Nombre",
        "addCategory": "Agregar Categoría",
        "updateCategory": "Actualizar Categoría",
        "delete": "Eliminar",
        "edit": "Editar",
        "preview": "Vista previa",
        "previewEmpty": "Sin nombre todavía",
        "iconKind": "Origen del icono",
        "iconKinds": {
            "none": "Sin icono",
            "preset": "Predefinido",
            "emoji": "Emoji",
            "image": "Imagen"
        },
        "iconColor": "Color del icono",
        "iconGroups": {
            "food": "Comida",
            "transport": "Transporte",
            "home": "Hogar",
            "health": "Salud",
            "leisure": "Ocio",
            "services": "Servicios",
            "money": "Dinero",
            "other": "Otros"
        },
        "pickImage": "Galería",
        "takePhoto": "Cámara",
        "removeIcon": "Quitar",
        "imageHint": "JPG, PNG o WEBP · máximo 1 MB · recorte 1:1.",
        "imagePermission": "Permite el acceso a la cámara o la galería para elegir una imagen.",
        "imageTooLarge": "La imagen supera 1 MB. Elige otra.",
        "imageMissing": "La imagen guardada no está; se muestra la letra.",
        "imageRequired": "Elige una imagen para este icono.",
        "imageSaveError": "No se pudo guardar la imagen. Inténtalo de nuevo.",
        "emojiHint": "Máximo 4 caracteres; el badge lo muestra centrado.",
        "emojiInvalid": "Usa un emoji de 1 a 4 caracteres.",
        "presetRequired": "Elige un icono predefinido.",
        "error": {
            "emptyFields": "Por favor, completa todos los campos."
        }
    },
    "recordTypes": {
        "name": "Nombre",
        "effect": "Efecto",
        "color": "Color"
    },
    "paymentTypes": {
        "name": "Nombre",
        "color": "Color"
    },
    "pickers": {
        "month": "Selecciona un mes"
    }
};
