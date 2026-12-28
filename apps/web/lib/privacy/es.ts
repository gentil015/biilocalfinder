import type { LegalText } from '../legal-text';

const text: LegalText = {
  title: 'Política de privacidad',
  intro: 'Esta página dice qué sabe BII LocalFinder de ti, por qué, quién puede verlo y cómo borrarlo. Vale para la web y la aplicación.',
  updated: 'Última actualización',
  date: '28 de diciembre de 2026',
  contents: 'En esta página',
  language: 'Leer en',
  write: 'Escríbenos',
  sections: [
    { id: 'who', title: 'Quiénes somos', text: 'BII LocalFinder está gestionado por BII Technologies en Kigali, Ruanda. Nosotros decidimos cómo se usan tus datos. Para cualquier pregunta sobre tus datos, escribe a {email} o llama al {phone}.' },
    {
      id: 'collect',
      title: 'Qué recogemos',
      items: [
        'Tu cuenta: nombre, teléfono, correo si lo das, foto, idioma y contraseña. Guardamos la contraseña de una forma que nadie puede leer.',
        'Si entras con Google: tu nombre, correo, foto y número de cuenta de Google.',
        'Si eres proveedor: nombre del negocio, servicios, precios, ciudad, horario, fotos de trabajos y equipo. Para las comprobaciones puedes enviar un documento de identidad, un documento del negocio o un permiso.',
        'Tus trabajos: solicitudes, lugares, fotos, precios, reservas, mensajes, opiniones, denuncias y disputas.',
        'Si nos pides que busquemos a alguien: lo que necesitas, el lugar y tu teléfono. No hace falta una cuenta.',
        'Tu ubicación, solo si la permites o si escribes un lugar.',
        'Lo que haces aquí: búsquedas, páginas que abres, cosas que guardas, y el anuncio o enlace que te trajo.',
        'Si activas las alertas: una dirección de tu teléfono o navegador, para que las alertas lleguen.',
        'Datos técnicos, como tu dirección de internet y el tipo de teléfono o navegador. Nuestra empresa de alojamiento los registra para mantener seguro el servicio.',
      ],
    },
    {
      id: 'why',
      title: 'Para qué los usamos',
      items: [
        'Para darte el servicio que pediste: cuenta, solicitudes, reservas y mensajes.',
        'Para comprobar a los proveedores, evitar engaños y resolver problemas. Esto te protege a ti, a otras personas y a nosotros.',
        'Para mostrarte mejores resultados y saber qué anuncios funcionan.',
        'Para enviarte alertas y novedades. Tú las eliges en tus ajustes.',
        'Para cumplir la ley.',
      ],
      after: 'No vendemos tus datos.',
    },
    {
      id: 'see',
      title: 'Quién puede verlos',
      items: [
        'Todo el mundo, también Google: la página pública de un proveedor, con su nombre, fotos, servicios, precios, ciudad y opiniones. Sus fotos de trabajos también pueden salir en la página Ideas. Una opinión muestra el nombre de pila del cliente.',
        'Los proveedores: una solicitud que les envías, o un trabajo que publicas para todos.',
        'La persona que reservas: tu teléfono y correo, solo después de acordar un trabajo.',
        'Las personas que trabajan para nosotros: lo que necesitan para comprobar a los proveedores, responderte y resolver disputas. Solo ellas pueden abrir los documentos de identidad.',
        'Si nos pides que busquemos a alguien: podemos dar lo que necesitas, el lugar y tu teléfono a una persona que pueda hacer el trabajo.',
        'La policía, un tribunal u otra autoridad, solo cuando la ley nos obliga.',
      ],
    },
    {
      id: 'companies',
      title: 'Empresas que nos ayudan',
      text: 'Estas empresas trabajan para nosotros y reciben solo lo que necesitan:',
      items: [
        'Vercel hace funcionar la web y cuenta las visitas. Otras empresas guardan nuestra base de datos y archivos, envían nuestros correos y nos avisan de fallos.',
        'Google se usa para entrar y para las alertas en Android. Expo envía las alertas de la aplicación. La empresa de tu navegador envía las alertas del navegador.',
        'Mapbox encuentra lugares. Las imágenes del mapa vienen de OpenStreetMap o del mapa de tu teléfono. Los tipos de cambio vienen de un servicio de tipos. Estas empresas pueden ver tu dirección de internet.',
        'Si pagas un plan en línea, una empresa de pagos cobra el pago. No vemos ni guardamos el número de tu tarjeta.',
      ],
    },
    {
      id: 'ai',
      title: 'El ayudante de IA',
      text: 'Cuando usas el ayudante de IA o una búsqueda con IA, tus palabras, y una foto si la añades, van a una empresa de IA: Google, Anthropic o Groq. Voyage AI nos ayuda a unir las búsquedas con las páginas de proveedores. Quitamos los teléfonos, correos y enlaces que reconocemos, pero no los nombres ni lo que sale en una foto. No escribas secretos ahí. La IA puede equivocarse. Si no quieres esto, usa la búsqueda normal y el formulario normal.',
    },
    { id: 'abroad', title: 'Datos fuera de Ruanda', text: 'Muchas de estas empresas guardan los datos en ordenadores fuera de Ruanda, por ejemplo en Europa o Estados Unidos. Les enviamos solo lo que necesitan para el trabajo descrito arriba.' },
    {
      id: 'time',
      title: 'Cuánto tiempo los guardamos',
      items: [
        'Tu cuenta y tus páginas: hasta que las borres.',
        'Documentos de identidad y permisos: hasta 6 meses después de la comprobación.',
        'Pruebas de una disputa: hasta 12 meses, y hasta que se cierre la disputa.',
        'Una petición de buscar a alguien: hasta 12 meses.',
        'Visitas, búsquedas y charlas con la IA: hasta 12 meses.',
        'Alertas leídas: hasta 6 meses.',
        'Registros de trabajos, precios y pagos: mientras hagan falta para la otra persona, la contabilidad y la ley.',
      ],
    },
    {
      id: 'rights',
      title: 'Tus derechos',
      text: 'Puedes:',
      items: [
        'ver tus datos y descargar una copia (Cuenta, luego «Privacidad y datos»);',
        'corregirlos en tu cuenta;',
        'borrarlos (mira la parte siguiente);',
        'pedirnos que paremos o limitemos un uso, o decir no a las novedades;',
        'quitar un permiso, como la ubicación o las alertas, en tu teléfono o navegador.',
      ],
      after: 'También puedes escribir a {email}. Respondemos en 30 días como máximo, y es gratis. Si nuestra respuesta no te convence, puedes quejarte ante la Oficina de Protección de Datos y Privacidad de Ruanda (dpo.gov.rw).',
    },
    {
      id: 'delete-account',
      title: 'Borrar tu cuenta',
      items: [
        'En la web o en la aplicación: abre Cuenta, luego «Privacidad y datos», y luego borra la cuenta. Si no tienes contraseña, crea una primero con «He olvidado mi contraseña».',
        'O escribe a {email} desde el correo de tu cuenta, o llama al {phone}. Primero comprobamos que eres tú.',
        'Si no tienes cuenta pero nos pediste buscar a alguien, escribe o llama también y borramos tu número.',
      ],
      after: 'Entonces borramos tu nombre, teléfono, correo, foto, página de proveedor, fotos de trabajos, mensajes, charlas con la IA, cosas guardadas y alertas. La otra persona conserva el registro de un trabajo que hicisteis, sin tu nombre: el servicio, el texto de la solicitud, sus fotos, el precio y las fechas. No se puede deshacer. Las copias de seguridad pueden durar un poco más.',
    },
    { id: 'browser', title: 'Qué guardamos en tu navegador', text: 'Usamos cookies solo para mantener tu sesión abierta y segura. Tu navegador también recuerda tu idioma, tus colores, los formularios sin terminar y un número al azar para tu visita. Ese número dura 30 días y nos muestra qué anuncio te trajo. No contiene tu nombre, pero si creas una cuenta podemos unir la visita a ella. Si tu navegador envía la señal «Global Privacy Control», no creamos este número. No usamos cookies publicitarias de otras empresas.' },
    { id: 'safety', title: 'Cómo los protegemos', text: 'Los datos viajan por una conexión cerrada (cifrada). Los documentos de identidad se guardan en un lugar privado. Ningún sistema es del todo seguro. Si tus datos se pierden o los roban, avisamos a la autoridad como dice la ley, y a ti si puede hacerte daño.' },
    { id: 'children', title: 'Menores', text: 'BII LocalFinder es para personas de 18 años o más. Si crees que un menor ha creado una cuenta, escríbenos y la borramos.' },
    { id: 'changes', title: 'Cambios', text: 'Si cambiamos esta página, cambiamos la fecha de arriba. Si el cambio es importante, también te lo decimos en tu cuenta.' },
  ],
};

export default text;
