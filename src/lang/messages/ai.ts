import type { MessageShape } from './types';

export const aiEn = {
  ai: {
    title: 'Data & AI',
    tabs: {
      export: 'Export',
      import: 'Import',
      agent: 'Agent',
    },
    blockGroups: {
      essential: 'Essential',
      planning: 'Planning',
      movements: 'Movements',
      tools: 'Tools',
    },
    scope: {
      title: 'Scope',
      description:
        'Narrow which groups and related entities the AI receives. Empty means everything.',
      groupsTitle: 'Groups',
      groupsHint: 'Choose one or more groups; order follows the global selector.',
      allGroups: 'All groups',
      selectedGroups: 'Groups selected: {count}',
      year: 'Year',
      allYears: 'All years',
      selectYear: 'Select year',
      clear: 'Clear',
      done: 'Done',
      noGroups: 'No groups in this year.',
      savingsTitle: 'Savings',
      savingsHint: 'Empty means every savings account.',
      allSavings: 'All savings',
      peopleTitle: 'People',
      peopleHint: 'Empty means every person.',
      allPeople: 'All people',
      shoppingTitle: 'Shopping lists',
      shoppingHint: 'Empty means every list.',
      allShopping: 'All lists',
      fixedsTitle: 'Fixed commitments',
      fixedsHint: 'Empty means every fixed commitment.',
      allFixeds: 'All commitments',
      financingsTitle: 'Financings',
      financingsHint: 'Empty means every financing.',
      allFinancings: 'All financings',
      vehicleTitle: 'Vehicles',
      vehicleHint: 'Empty means every vehicle.',
      allVehicles: 'All vehicles',
      bagsTitle: 'Bags',
      bagsHint: 'Empty means every bag.',
      allBags: 'All bags',
    },
    blocks: {
      catalogs: {
        label: 'Catalogs',
        description: 'Payment types, methods, categories and record types.',
      },
      groups: {
        label: 'Groups',
        description: 'Periods, goals and calendar months.',
      },
      people: {
        label: 'People',
        description: 'Active people and their notes.',
      },
      budgets: {
        label: 'Budgets',
        description: 'Templates, plans and budget lines.',
      },
      shopping: {
        label: 'Shopping',
        description: 'Open and closed lists with their items.',
      },
      fixeds: {
        label: 'Commitments',
        description: 'Recurring fixed transactions.',
      },
      financings: {
        label: 'Financings',
        description: 'Installments, loans and payment schedules.',
      },
      savings: {
        label: 'Savings',
        description: 'Savings accounts, goals and movements.',
      },
      vehicle: {
        label: 'Vehicle',
        description: 'Vehicles, fuel, maintenance and reminders.',
      },
      bags: {
        label: 'Bags',
        description: 'Bags and their copied values.',
      },
      records: {
        label: 'Records',
        description: 'Movements and credit card payments.',
      },
      shared: {
        label: 'Shared',
        description: 'Participants, splits and settlements.',
      },
      closings: {
        label: 'Closing',
        description: 'Period closings and their lines.',
      },
    },
    errors: {
      AI_FORMAT_INVALID: 'The file is not valid PocketTool AI JSON.',
      AI_VERSION_UNSUPPORTED: 'This file was made with a newer version.',
      AI_BLOCK_UNKNOWN: 'The file contains a block this version does not know.',
      AI_REF_MISSING: 'A reference is missing or cannot be resolved.',
      AI_REF_DUPLICATE: 'Two entities share the same reference.',
      AI_LINK_SKIPPED: 'No linked record; summaries are not affected.',
      AI_FORMAT_NORMALIZED: 'Simplified budget converted',
      AI_REQUIRED: 'A required field is missing.',
      AI_AMOUNT_INVALID: 'An amount is invalid or out of range.',
      AI_DATE_INVALID: 'A date is invalid or has the wrong format.',
      AI_LIMIT_EXCEEDED: 'The file exceeds the size or entity limit.',
      AI_DUPLICATE_WARNING:
        'A record looks like one that already exists. Review it before applying; it is not blocked.',
      AI_IMPORT_FAILED: 'The database rejected the change; nothing was written.',
    },
    responsibility: {
      title: 'Before you share',
      body: 'Everything is generated on your phone. PocketTool does not send data to any server; you decide what to share.',
      privacy:
        'What you share with an external AI is your responsibility and outside PocketTool’s control. Review the output before importing it.',
      noNetwork: 'No network calls, no telemetry.',
      notBackup:
        'This is not a backup. Use the SQL backup to restore the app.',
      notAdvice:
        'AI output can be wrong and is not financial advice. Check amounts, dates and assumptions.',
    },
    export: {
      title: 'Export data',
      description:
        'Choose blocks and groups, preview the result and share it with an external AI.',
      blocksTitle: 'Blocks',
      blocksDescription: 'Only sections enabled in Experience are shown.',
      blocksEmpty: 'There are no blocks available for the active sections.',
      editBlocks: 'Edit',
      doneEditing: 'Done',
      noBlocks: 'No blocks selected',
      groupsTitle: 'Groups',
      groupsHint: 'Empty means every group.',
      allGroups: 'All groups',
      globalBlocks:
        'The selected blocks are global: they are exported in full.',
      mixedGlobal:
        'Global blocks are exported in full even when you filter by group.',
      optionsTitle: 'Options',
      includeNotes: 'Include notes and descriptions',
      includeNotesHint: 'Turn this off to leave free text out of the file.',
      includeContext: 'Include catalog context',
      includeContextHint:
        'Adds groups, catalogs, people and commitments so the AI uses your names.',
      format: 'Format',
      formatHint: 'JSON for data, Markdown for a ready-to-paste package.',
      formats: {
        json: 'JSON',
        markdown: 'Markdown for AI',
        template: 'Empty template',
      },
      task: 'Prompt or task (optional)',
      taskHint: 'Adds a task prompt to the Markdown package.',
      noTask: 'No task prompt',
      previewTitle: 'Preview',
      previewDescription:
        'Generated in memory on your phone. Nothing is uploaded.',
      previewBlocks: 'Blocks selected: {count}',
      previewEntities: 'Total entities: {count}',
      previewSize: '{size}',
      previewLoading: 'Counting blocks…',
      previewEmpty:
        'The selected blocks have no data yet. You can still export a valid empty file.',
      previewError: 'The preview could not be generated.',
      templateNoData:
        'The empty template contains examples only, never your real data.',
      dataSection: '## Data',
      taskSection: '## Task',
      templateHelp:
        'Example row. Replace the values with your own and remove this help field.',
      share: 'Share',
      save: 'Save to device',
      copy: 'Copy',
      shareReady: 'File ready to share.',
      saveReady: 'File saved on your device.',
      copyReady: 'File content copied to the clipboard.',
      shareUnavailable: 'Sharing is not available on this device.',
      errorTitle: 'Export',
      errorBody: 'The file could not be generated.',
      emptyTitle: 'Nothing to export yet',
      emptyDescription:
        'Add records or catalogs, or import a file from another PocketTool.',
      selectedCount: 'Selected: {count}',
    },
    import: {
      title: 'Import data',
      description:
        'Paste a JSON or Markdown file, review the preview and import it atomically.',
      inputLabel: 'Paste JSON or Markdown',
      inputHint: 'Only PocketTool AI JSON or Markdown is accepted. SQL is rejected.',
      inputPlaceholder: 'Paste the generated JSON or Markdown here…',
      pickFile: 'Choose file',
      paste: 'Paste from clipboard',
      clear: 'Clear',
      selectedFile: 'File: {name}',
      reading: 'Reading and validating…',
      emptyTitle: 'Paste or choose a file',
      emptyDescription:
        'The preview shows what will be created, what will be reused and any errors before writing.',
      invalidTitle: 'Invalid file',
      invalidBody:
        'The text is not a valid PocketTool AI document. Nothing was written.',
      sqlRejected: 'SQL dumps are not accepted here. Use the SQL backup.',
      errorsFound: 'Review these errors before importing.',
      warningsFound: 'The file is valid with warnings.',
      validTitle: 'Ready to import',
      validBody: 'The preview is valid. Importing is all or nothing.',
      hiddenBlocks:
        'This file includes blocks from hidden sections: {blocks}. Enable those sections to import it.',
      tokenMismatch:
        'The catalog token in the file differs from your current catalogs. Names may not match; review the preview.',
      summaryTitle: 'Preview',
      summaryBlocks: 'Blocks in the file: {count}',
      summaryEntities: 'Entities: {count}',
      summaryCreate: 'To create: {count}',
      summaryReuse: 'To reuse: {count}',
      canApply: 'Can import',
      cannotApply: 'Has errors',
      createsTitle: 'Will be created',
      reusesTitle: 'Will be reused',
      none: 'None',
      moreEntities: '+{count} more',
      issuesTitle: 'Issues',
      warningsTitle: 'Warnings',
      issuePath: 'Path: {path}',
      optionsTitle: 'Import options',
      createCatalogs: 'Create missing catalogs',
      createCatalogsHint:
        'Adds categories, payment methods, payment types and record types that do not exist.',
      createGroups: 'Create missing groups',
      createGroupsHint:
        'Adds groups from the file when the name, year and month do not exist.',
      apply: 'Import',
      confirmTitle: 'Confirm import',
      confirmMessage:
        'A full SQL backup will be created before writing. If anything fails, nothing is written.',
      confirmSummary: 'Entities: {entities} · Blocks: {blocks}',
      backupNotice:
        'You can restore the previous backup from the result screen if something looks wrong.',
      atomicNotice: 'The import is all or nothing: no partial writes.',
      confirmApply: 'Import',
      backupError:
        'The previous backup could not be created. Nothing was imported.',
      applySuccessTitle: 'Import complete',
      applySuccessMessage: 'Entities processed: {count}.',
      resultTitle: 'Import result',
      resultDescription:
        'Review the affected section. The previous backup is still available.',
      affectedSection: 'View affected section',
      restorePrevious: 'Restore backup',
      restoreConfirmTitle: 'Restore previous backup?',
      restoreConfirmMessage:
        'The app will return to the state before the last import. Current changes made after it will be lost.',
      errorResultTitle: 'Import failed',
      errorResultBody: 'Nothing was written to the database.',
      fileErrorTitle: 'Import file',
      clipboardEmpty: 'The clipboard is empty.',
      clipboardError: 'The clipboard could not be read.',
    },
    agent: {
      title: 'Agent',
      description:
        'Copy a system prompt with your current catalogs and use it in any external AI.',
      copy: 'Copy',
      share: 'Share',
      preview: 'Preview',
      updateAndCopy: 'Update and copy',
      token: 'Catalog token',
      copiedAt: 'Last copied',
      updated: 'Up to date',
      stale: 'Out of date',
      reenter:
        'If you added categories, methods, types, people or groups, copy this prompt again.',
      exportDataForTask: 'Export data for this task',
      copyPrompt: 'Copy prompt',
      updatedToast: 'Agent prompt copied.',
      staleToast: 'Catalogs changed. Copy the prompt again.',
      contextLoading: 'Building the prompt with your current catalogs…',
      contextError: 'The catalogs could not be loaded.',
      contextRetry: 'Retry',
      neverCopied: 'Not copied yet',
      notCopied: 'Not copied yet',
      notCopiedDescription:
        'Copy the system prompt once to mark it as your current version.',
      copiedAtValue: 'Copied on {date}',
      updatedDescription:
        'The saved prompt matches your current catalogs and groups.',
      staleDescription:
        'Catalogs, groups or people changed. Copy the prompt again before using it.',
      previewTitle: 'Agent prompt preview',
      previewDescription:
        'The prompt includes your live catalogs. It does not send or export data by itself.',
      previewCopy: 'Copy prompt',
      blocksTitle: 'Recommended blocks',
      tasksTitle: 'Tasks',
      tasksDescription:
        'Each task copies a prompt ready for an external AI and can preselect its data.',
      copiedTaskToast: 'Task prompt copied.',
      sharedToast: 'Prompt file ready to share.',
      decisionTitle: 'Decisions and assumptions',
      decisionNotice:
        'The AI must explain its assumptions, show ranges and never present the result as financial advice. Review it before acting.',
    },
    tasks: {
      budget: {
        title: 'Create a budget',
        description: 'Build a plan with realistic amounts and priorities.',
      },
      budgetFromActuals: {
        title: 'Budget from spending',
        description: 'Analyze records and propose a budget.',
      },
      shoppingFromInvoice: {
        title: 'Shopping list from an invoice',
        description: 'Turn a receipt or photo into a list.',
      },
      recordsFromInvoice: {
        title: 'Records from an invoice',
        description: 'Create movements from a receipt or text.',
      },
      savingsPlan: {
        title: 'Savings plan',
        description: 'Design a goal, contributions and target date.',
      },
      commitmentDecision: {
        title: 'Can I take on a commitment?',
        description: 'Evaluate a new fixed payment or financing.',
      },
      debtPlan: {
        title: 'Order debts',
        description: 'Prioritize debts and plan payments.',
      },
      vehicleDecision: {
        title: 'Vehicle decision',
        description: 'Compare repairing, replacing or selling.',
      },
      vehicleFromInvoice: {
        title: 'Fuel or maintenance from an invoice',
        description: 'Log vehicle costs from a receipt.',
      },
      catalogs: {
        title: 'Initial catalogs',
        description: 'Propose categories, types and methods.',
      },
      closingReview: {
        title: 'Review the closing',
        description: 'Check availability, reserves and obligations.',
      },
      peopleReconcile: {
        title: 'Reconcile people',
        description: 'Compare shared purchases and settlements.',
      },
    },
  },
} as const;

export const aiEs: MessageShape<typeof aiEn> = {
  ai: {
    title: 'Datos e IA',
    tabs: {
      export: 'Exportar',
      import: 'Importar',
      agent: 'Agente',
    },
    blockGroups: {
      essential: 'Esencial',
      planning: 'Planificación',
      movements: 'Movimientos',
      tools: 'Herramientas',
    },
    scope: {
      title: 'Alcance',
      description:
        'Limita qué grupos y entidades relacionadas recibe la IA. Vacío significa todo.',
      groupsTitle: 'Grupos',
      groupsHint: 'Elige uno o varios grupos; el orden sigue al selector global.',
      allGroups: 'Todos los grupos',
      selectedGroups: 'Grupos seleccionados: {count}',
      year: 'Año',
      allYears: 'Todos los años',
      selectYear: 'Seleccionar año',
      clear: 'Limpiar',
      done: 'Listo',
      noGroups: 'No hay grupos en este año.',
      savingsTitle: 'Ahorros',
      savingsHint: 'Vacío significa todas las cuentas de ahorro.',
      allSavings: 'Todos los ahorros',
      peopleTitle: 'Personas',
      peopleHint: 'Vacío significa todas las personas.',
      allPeople: 'Todas las personas',
      shoppingTitle: 'Listas de compras',
      shoppingHint: 'Vacío significa todas las listas.',
      allShopping: 'Todas las listas',
      fixedsTitle: 'Compromisos fijos',
      fixedsHint: 'Vacío significa todos los compromisos fijos.',
      allFixeds: 'Todos los compromisos',
      financingsTitle: 'Financiamientos',
      financingsHint: 'Vacío significa todos los financiamientos.',
      allFinancings: 'Todos los financiamientos',
      vehicleTitle: 'Vehículos',
      vehicleHint: 'Vacío significa todos los vehículos.',
      allVehicles: 'Todos los vehículos',
      bagsTitle: 'Bolsas',
      bagsHint: 'Vacío significa todas las bolsas.',
      allBags: 'Todas las bolsas',
    },
    blocks: {
      catalogs: {
        label: 'Catálogos',
        description:
          'Tipos de pago, métodos, categorías y tipos de registro.',
      },
      groups: {
        label: 'Grupos',
        description: 'Periodos, metas y meses del calendario.',
      },
      people: {
        label: 'Personas',
        description: 'Personas activas y sus notas.',
      },
      budgets: {
        label: 'Presupuestos',
        description: 'Plantillas, planes y líneas de presupuesto.',
      },
      shopping: {
        label: 'Compras',
        description: 'Listas abiertas y cerradas con sus artículos.',
      },
      fixeds: {
        label: 'Compromisos',
        description: 'Transacciones fijas recurrentes.',
      },
      financings: {
        label: 'Financiamientos',
        description: 'Cuotas, préstamos y calendarios de pago.',
      },
      savings: {
        label: 'Ahorros',
        description: 'Cuentas de ahorro, metas y movimientos.',
      },
      vehicle: {
        label: 'Vehículo',
        description: 'Vehículos, combustible, mantenimiento y recordatorios.',
      },
      bags: {
        label: 'Bolsas',
        description: 'Bolsas y sus valores copiados.',
      },
      records: {
        label: 'Registros',
        description: 'Movimientos y pagos de tarjeta de crédito.',
      },
      shared: {
        label: 'Compartidos',
        description: 'Participantes, repartos y liquidaciones.',
      },
      closings: {
        label: 'Cierre',
        description: 'Cierres del periodo y sus líneas.',
      },
    },
    errors: {
      AI_FORMAT_INVALID: 'El archivo no es JSON válido de PocketTool AI.',
      AI_VERSION_UNSUPPORTED: 'El archivo se creó con una versión más nueva.',
      AI_BLOCK_UNKNOWN:
        'El archivo contiene un bloque que esta versión no conoce.',
      AI_REF_MISSING: 'Falta una referencia o no se puede resolver.',
      AI_REF_DUPLICATE: 'Dos entidades comparten la misma referencia.',
      AI_LINK_SKIPPED: 'Sin registro vinculado; no afecta resúmenes.',
      AI_FORMAT_NORMALIZED: 'Presupuesto simplificado convertido',
      AI_REQUIRED: 'Falta un campo obligatorio.',
      AI_AMOUNT_INVALID: 'Un monto es inválido o está fuera de rango.',
      AI_DATE_INVALID: 'Una fecha es inválida o tiene el formato incorrecto.',
      AI_LIMIT_EXCEEDED: 'El archivo supera el tamaño o el límite de entidades.',
      AI_DUPLICATE_WARNING:
        'Un registro parece existir ya. Revísalo antes de aplicar; no se bloquea.',
      AI_IMPORT_FAILED:
        'La base de datos rechazó el cambio; no se escribió nada.',
    },
    responsibility: {
      title: 'Antes de compartir',
      body: 'Todo se genera en tu teléfono. PocketTool no envía datos a ningún servidor; tú decides qué compartir.',
      privacy:
        'Lo que compartas con una IA externa es tu responsabilidad y queda fuera del control de PocketTool. Revisa la salida antes de importarla.',
      noNetwork: 'Sin llamadas de red ni telemetría.',
      notBackup:
        'Esto no es un respaldo. Usa el backup SQL para restaurar la app.',
      notAdvice:
        'La salida de la IA puede ser incorrecta y no es asesoría financiera. Verifica montos, fechas y supuestos.',
    },
    export: {
      title: 'Exportar datos',
      description:
        'Elige bloques y grupos, revisa la vista previa y compártela con una IA externa.',
      blocksTitle: 'Bloques',
      blocksDescription:
        'Solo aparecen las secciones activas en Experiencia.',
      blocksEmpty: 'No hay bloques disponibles para las secciones activas.',
      editBlocks: 'Editar',
      doneEditing: 'Listo',
      noBlocks: 'Ningún bloque seleccionado',
      groupsTitle: 'Grupos',
      groupsHint: 'Vacío significa todos los grupos.',
      allGroups: 'Todos los grupos',
      globalBlocks:
        'Los bloques elegidos son globales: se exportan completos.',
      mixedGlobal:
        'Los bloques globales se exportan completos aunque filtres por grupo.',
      optionsTitle: 'Opciones',
      includeNotes: 'Incluir notas y descripciones',
      includeNotesHint: 'Apágalo para dejar el texto libre fuera del archivo.',
      includeContext: 'Incluir contexto de catálogos',
      includeContextHint:
        'Agrega grupos, catálogos, personas y compromisos para que la IA use tus nombres.',
      format: 'Formato',
      formatHint: 'JSON para datos, Markdown para pegar directo en la IA.',
      formats: {
        json: 'JSON',
        markdown: 'Markdown para IA',
        template: 'Plantilla vacía',
      },
      task: 'Prompt o tarea (opcional)',
      taskHint: 'Agrega un prompt de tarea al paquete Markdown.',
      noTask: 'Sin prompt de tarea',
      previewTitle: 'Vista previa',
      previewDescription:
        'Se genera en memoria en tu teléfono. No se sube nada.',
      previewBlocks: 'Bloques seleccionados: {count}',
      previewEntities: 'Entidades totales: {count}',
      previewSize: '{size}',
      previewLoading: 'Contando bloques…',
      previewEmpty:
        'Los bloques elegidos todavía no tienen datos. Aun así puedes exportar un archivo vacío válido.',
      previewError: 'No se pudo generar la vista previa.',
      templateNoData:
        'La plantilla vacía solo contiene ejemplos, nunca tus datos reales.',
      dataSection: '## Datos',
      taskSection: '## Tarea',
      templateHelp:
        'Fila de ejemplo. Reemplaza los valores y elimina este campo de ayuda.',
      share: 'Compartir',
      save: 'Guardar en dispositivo',
      copy: 'Copiar',
      shareReady: 'Archivo listo para compartir.',
      saveReady: 'Archivo guardado en tu dispositivo.',
      copyReady: 'Contenido del archivo copiado al portapapeles.',
      shareUnavailable: 'Compartir no está disponible en este dispositivo.',
      errorTitle: 'Exportar',
      errorBody: 'No se pudo generar el archivo.',
      emptyTitle: 'Aún no hay nada que exportar',
      emptyDescription:
        'Agrega registros o catálogos, o importa un archivo de otro PocketTool.',
      selectedCount: 'Seleccionados: {count}',
    },
    import: {
      title: 'Importar datos',
      description:
        'Pega un archivo JSON o Markdown, revisa la vista previa e impórtalo todo o nada.',
      inputLabel: 'Pegar JSON o Markdown',
      inputHint:
        'Solo se acepta JSON o Markdown de PocketTool AI. El SQL se rechaza.',
      inputPlaceholder: 'Pega aquí el JSON o Markdown generado…',
      pickFile: 'Elegir archivo',
      paste: 'Pegar del portapapeles',
      clear: 'Limpiar',
      selectedFile: 'Archivo: {name}',
      reading: 'Leyendo y validando…',
      emptyTitle: 'Pega o elige un archivo',
      emptyDescription:
        'La vista previa muestra qué se creará, qué se reutilizará y los errores antes de escribir.',
      invalidTitle: 'Archivo inválido',
      invalidBody:
        'El texto no es un documento válido de PocketTool AI. No se escribió nada.',
      sqlRejected: 'Aquí no se aceptan volcados SQL. Usa el respaldo SQL.',
      errorsFound: 'Revisa estos errores antes de importar.',
      warningsFound: 'El archivo es válido con advertencias.',
      validTitle: 'Listo para importar',
      validBody: 'La vista previa es válida. La importación es todo o nada.',
      hiddenBlocks:
        'Este archivo incluye bloques de secciones ocultas: {blocks}. Activa esas secciones para importarlo.',
      tokenMismatch:
        'El token de catálogos del archivo no coincide con tus catálogos actuales. Puede que los nombres no coincidan; revisa la vista previa.',
      summaryTitle: 'Vista previa',
      summaryBlocks: 'Bloques en el archivo: {count}',
      summaryEntities: 'Entidades: {count}',
      summaryCreate: 'Por crear: {count}',
      summaryReuse: 'Por reutilizar: {count}',
      canApply: 'Se puede importar',
      cannotApply: 'Tiene errores',
      createsTitle: 'Se crearán',
      reusesTitle: 'Se reutilizarán',
      none: 'Ninguna',
      moreEntities: '+{count} más',
      issuesTitle: 'Incidencias',
      warningsTitle: 'Advertencias',
      issuePath: 'Ruta: {path}',
      optionsTitle: 'Opciones de importación',
      createCatalogs: 'Crear catálogos faltantes',
      createCatalogsHint:
        'Agrega categorías, métodos de pago, tipos de pago y tipos de registro que no existan.',
      createGroups: 'Crear grupos faltantes',
      createGroupsHint:
        'Agrega grupos del archivo cuando no exista el mismo nombre, año y mes.',
      apply: 'Importar',
      confirmTitle: 'Confirmar importación',
      confirmMessage:
        'Se creará un respaldo SQL completo antes de escribir. Si algo falla, no se escribe nada.',
      confirmSummary: 'Entidades: {entities} · Bloques: {blocks}',
      backupNotice:
        'Puedes restaurar el respaldo previo desde el resultado si algo no cuadra.',
      atomicNotice: 'La importación es todo o nada: no hay escrituras parciales.',
      confirmApply: 'Importar',
      backupError:
        'No se pudo crear el respaldo previo. No se importó nada.',
      applySuccessTitle: 'Importación completada',
      applySuccessMessage: 'Entidades procesadas: {count}.',
      resultTitle: 'Resultado de la importación',
      resultDescription:
        'Revisa la sección afectada. El respaldo previo sigue disponible.',
      affectedSection: 'Ver sección afectada',
      restorePrevious: 'Restaurar respaldo',
      restoreConfirmTitle: '¿Restaurar el respaldo previo?',
      restoreConfirmMessage:
        'La app volverá al estado anterior a la última importación. Se perderán los cambios posteriores.',
      errorResultTitle: 'La importación falló',
      errorResultBody: 'No se escribió nada en la base de datos.',
      fileErrorTitle: 'Archivo de importación',
      clipboardEmpty: 'El portapapeles está vacío.',
      clipboardError: 'No se pudo leer el portapapeles.',
    },
    agent: {
      title: 'Agente',
      description:
        'Copia un system prompt con tus catálogos actuales y úsalo en cualquier IA externa.',
      copy: 'Copiar',
      share: 'Compartir',
      preview: 'Vista previa',
      updateAndCopy: 'Actualizar y copiar',
      token: 'Token de catálogos',
      copiedAt: 'Última copia',
      updated: 'Actualizado',
      stale: 'Desactualizado',
      reenter:
        'Si agregaste categorías, métodos, tipos, personas o grupos, vuelve a copiar este prompt.',
      exportDataForTask: 'Exportar datos para esta tarea',
      copyPrompt: 'Copiar prompt',
      updatedToast: 'Prompt del agente copiado.',
      staleToast: 'Los catálogos cambiaron. Vuelve a copiar el prompt.',
      contextLoading: 'Armando el prompt con tus catálogos actuales…',
      contextError: 'No se pudieron cargar los catálogos.',
      contextRetry: 'Reintentar',
      neverCopied: 'Aún no copiado',
      notCopied: 'Aún no copiado',
      notCopiedDescription:
        'Copia el system prompt una vez para marcarlo como tu versión actual.',
      copiedAtValue: 'Copiado el {date}',
      updatedDescription:
        'El prompt guardado coincide con tus catálogos y grupos actuales.',
      staleDescription:
        'Cambiaron catálogos, grupos o personas. Vuelve a copiar el prompt antes de usarlo.',
      previewTitle: 'Vista previa del prompt del agente',
      previewDescription:
        'El prompt incluye tus catálogos vigentes. Por sí solo no envía ni exporta datos.',
      previewCopy: 'Copiar prompt',
      blocksTitle: 'Bloques recomendados',
      tasksTitle: 'Tareas',
      tasksDescription:
        'Cada tarea copia un prompt listo para una IA externa y puede preseleccionar sus datos.',
      copiedTaskToast: 'Prompt de la tarea copiado.',
      sharedToast: 'Archivo del prompt listo para compartir.',
      decisionTitle: 'Decisiones y supuestos',
      decisionNotice:
        'La IA debe explicar sus supuestos, mostrar rangos y nunca presentar el resultado como asesoría financiera. Revísalo antes de actuar.',
    },
    tasks: {
      budget: {
        title: 'Crear un presupuesto',
        description: 'Arma un plan con montos y prioridades realistas.',
      },
      budgetFromActuals: {
        title: 'Presupuesto desde gastos',
        description: 'Analiza registros y propone un presupuesto.',
      },
      shoppingFromInvoice: {
        title: 'Lista de compras desde una factura',
        description: 'Convierte una factura o foto en lista.',
      },
      recordsFromInvoice: {
        title: 'Registros desde una factura',
        description: 'Crea movimientos desde una factura o texto.',
      },
      savingsPlan: {
        title: 'Plan de ahorro',
        description: 'Diseña meta, aportes y fecha objetivo.',
      },
      commitmentDecision: {
        title: '¿Puedo asumir un compromiso?',
        description: 'Evalúa un nuevo fijo o financiamiento.',
      },
      debtPlan: {
        title: 'Ordenar deudas',
        description: 'Prioriza deudas y planifica pagos.',
      },
      vehicleDecision: {
        title: 'Decisión del vehículo',
        description: 'Compara reparar, cambiar o vender.',
      },
      vehicleFromInvoice: {
        title: 'Combustible o mantenimiento desde factura',
        description: 'Registra costos del vehículo desde una factura.',
      },
      catalogs: {
        title: 'Catálogos iniciales',
        description: 'Propón categorías, tipos y métodos.',
      },
      closingReview: {
        title: 'Revisar el cierre',
        description: 'Revisa disponibilidad, reservas y obligaciones.',
      },
      peopleReconcile: {
        title: 'Conciliar personas',
        description: 'Compara compras compartidas y liquidaciones.',
      },
    },
  },
};
