import type { MessageShape } from './types';

export const commonEn = {
    "confirm": "Accept",
    "cancel": "Cancel",
    "save": "Save",
    "close": "Close",
    "moreInfo": "More information",
    "required": "Required field",
    "formErrorTitle": "Complete the highlighted fields",
    "expandActions": "More actions",
    "collapseActions": "Close actions",
    "selectPlaceholder": "Select an option",
    "noOptions": "No options available",
    "searchPlaceholder": "Search",
    "confirmDelete": "Are you sure you want to delete this?",
    "delete": "Delete",
    "dbErrors": {
        "DB_MIGRATION_REQUIRED": "The database is not up to date. Restart the app and try again.",
        "DB_DUPLICATE": "That value already exists.",
        "DB_REQUIRED": "A required field is missing.",
        "DB_FOREIGN_KEY": "A related record no longer exists.",
        "DB_UNKNOWN": "The database could not complete the action."
    },
    "edit": {
        "group": "Edit group",
        "paymentType": "Edit payment type",
        "category": "Edit category",
        "recordType": "Edit record type",
        "paymentMethod": "Edit payment method",
        "record": "Edit record",
        "savings": "Edit savings",
        "budget": "Edit budget"
    },
    "add": {
        "group": "Add group",
        "paymentType": "Add payment type",
        "paymentMethod": "Add payment method",
        "category": "Add category",
        "recordType": "Add record type",
        "record": "Add record",
        "savings": "Add savings",
        "budget": "Add budget",
        "fixed": "Add fixed transaction"
    },
    "year-error": "Invalid year",
    "toast": {
        "empty": "Please fill in all the inputs.",
        "added": "Successfully added!",
        "edited": "Changes saved!",
        "deleted": "Successfully removed!",
        "error": "The action could not be completed"
    },
    "vehicle": "Vehicle",
    "year": "Year"
} as const;

export const commonEs: MessageShape<typeof commonEn> = {
    "confirm": "Aceptar",
    "cancel": "Cancelar",
    "save": "Guardar",
    "close": "Cerrar",
    "moreInfo": "Más información",
    "required": "Campo obligatorio",
    "formErrorTitle": "Completa los campos marcados",
    "expandActions": "Más acciones",
    "collapseActions": "Cerrar acciones",
    "selectPlaceholder": "Selecciona una opción",
    "noOptions": "No hay opciones disponibles",
    "searchPlaceholder": "Buscar",
    "confirmDelete": "¿Estás seguro de que quieres eliminar esto?",
    "delete": "Eliminar",
    "dbErrors": {
        "DB_MIGRATION_REQUIRED": "La base de datos no está actualizada. Reinicia la app e inténtalo de nuevo.",
        "DB_DUPLICATE": "Ese valor ya existe.",
        "DB_REQUIRED": "Falta un campo obligatorio.",
        "DB_FOREIGN_KEY": "Un registro relacionado ya no existe.",
        "DB_UNKNOWN": "La base de datos no pudo completar la acción."
    },
    "edit": {
        "group": "Editar grupo",
        "paymentType": "Editar tipo de pago",
        "category": "Editar categoría",
        "recordType": "Editar tipo de registro",
        "paymentMethod": "Editar método de pago",
        "record": "Editar registro",
        "savings": "Editar ahorro",
        "budget": "Editar presupuesto"
    },
    "add": {
        "group": "Agregar grupo",
        "paymentType": "Agregar tipo de pago",
        "paymentMethod": "Agregar método de pago",
        "category": "Agregar categoría",
        "recordType": "Agregar tipo de registro",
        "record": "Agregar registro",
        "savings": "Agregar ahorro",
        "budget": "Agregar presupuesto",
        "fixed": "Agregar transacción fija"
    },
    "year-error": "Año no válido",
    "toast": {
        "empty": "Por favor, completa todos los campos.",
        "added": "¡Agregado con éxito!",
        "edited": "¡Cambios guardados!",
        "deleted": "¡Eliminado con éxito!",
        "error": "No se pudo completar la acción"
    },
    "vehicle": "Vehículo",
    "year": "Año"
};
