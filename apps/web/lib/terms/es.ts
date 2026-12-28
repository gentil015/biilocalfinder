import type { LegalText } from '../legal-text';

const text: LegalText = {
  title: 'Términos y condiciones',
  intro: 'Estas son las reglas para usar BII LocalFinder, en la web y en la app. Están escritas con palabras sencillas. Léelas antes de crear una cuenta.',
  version: 'Versión',
  updated: 'Última actualización',
  date: '28 de diciembre de 2026',
  contents: 'En esta página',
  language: 'Leer en',
  write: 'Escríbenos',
  sections: [
    { id: 'who', title: 'Quiénes somos', text: 'BII LocalFinder lo gestiona BII Technologies en Kigali, Ruanda. Ayuda a encontrar a alguien para un trabajo, pedir precios, reservar y dejar una reseña. Puedes contactarnos en {email} o en el {phone}.' },
    { id: 'agree', title: 'Aceptar estas reglas', text: 'Todos pueden mirar, y pedirnos que busquemos a alguien, sin cuenta. Para pedir un precio a un proveedor, reservar u ofrecer servicios necesitas una cuenta. Aceptas estas reglas al crearla. Si no estás de acuerdo, no crees una cuenta.' },
    {
      id: 'account',
      title: 'Tu cuenta',
      items: [
        'Debes tener 18 años o más.',
        'Da tu nombre real y un teléfono o correo que sea tuyo. Mantenlos al día.',
        'Guarda en secreto tu contraseña y tus códigos. Nuestro equipo nunca los pide.',
        'Si otra persona usó tu cuenta, cambia la contraseña y avísanos en {email} o en el {phone}.',
        'No te hagas pasar por otra persona ni crees una cuenta nueva para saltarte un bloqueo.',
        'Eres responsable de lo que se hace con tu cuenta, salvo que la ley diga otra cosa.',
      ],
    },
    { id: 'independent', title: 'Los proveedores son independientes', text: 'Los proveedores son personas y empresas independientes. No son nuestros empleados, agentes ni socios. El acuerdo sobre un trabajo es entre el cliente y el proveedor. Nosotros no somos parte de ese acuerdo.' },
    {
      id: 'clients',
      title: 'Si eres cliente',
      items: [
        'Pide solo trabajos que de verdad necesites y describe bien el trabajo, el lugar y el momento.',
        'Antes de aceptar un precio, mira qué incluye, qué no incluye y el día.',
        'Da al proveedor un acceso seguro al lugar y paga lo acordado.',
        'Si no puedes cumplir la hora, avisa al proveedor lo antes posible.',
      ],
    },
    {
      id: 'providers',
      title: 'Si eres proveedor',
      items: [
        'Ofrece solo trabajos que de verdad sabes hacer, con precios, fotos y lugares reales.',
        'Di claramente en tu precio qué incluye y qué cuesta aparte.',
        'Llega a la hora acordada y trabaja bien y con seguridad.',
        'Debes tener los permisos, el seguro y los papeles fiscales que la ley pide para tu trabajo. Para algunos trabajos, como la electricidad, te pedimos que nos envíes el permiso.',
        'Algunas páginas de proveedores solo se publican cuando nuestro equipo da el visto bueno.',
      ],
    },
    { id: 'checks', title: 'Qué significa «Verificado»', text: 'Nuestro equipo puede revisar documentos que envía un proveedor, como una identificación, un documento de empresa o un permiso. «Verificado» significa que revisamos un documento así en un momento dado. No es una promesa de que el trabajo será bueno o seguro. Podemos quitar esa marca, y puede caducar. Usa siempre también tu propio criterio.' },
    {
      id: 'booking',
      title: 'Cómo funciona una reserva',
      items: [
        'Pedir un precio es gratis y no es una reserva.',
        'El proveedor envía un precio. Cuando el cliente lo acepta, hay una reserva.',
        'Cada parte puede cancelar en la app o en la web antes de que empiece el trabajo.',
        'Si quieres cambiar el día, el trabajo o el precio, acordadlo en el chat, para que ambos lo tengáis por escrito.',
      ],
    },
    {
      id: 'money',
      title: 'El dinero',
      items: [
        'Los clientes pagan directamente a los proveedores. No cobramos, guardamos ni pasamos ese dinero, y no nos quedamos con ninguna parte.',
        'Antes de empezar, acordad el precio, cuándo y cómo pagar, y qué pasa con un anticipo si alguien cancela.',
        'Como ese dinero no pasa por nosotros, no podemos devolverlo. Podemos ayudaros a hablar (mira «Cuando algo sale mal»).',
        'Los proveedores pueden usar BII LocalFinder gratis y elegir un plan de pago. Ves el precio y lo que recibes antes de elegir. Si pagas en línea, una empresa de pagos cobra el pago.',
        'Puedes cancelar un plan en cualquier momento en sus ajustes. Si crees que un pago de un plan está mal, escribe a {email} y lo revisamos.',
      ],
    },
    {
      id: 'not-allowed',
      title: 'Lo que no se permite',
      items: [
        'Engaños, papeles falsos, cuentas falsas, fotos falsas de trabajos o trabajos falsos.',
        'Amenazas, insultos, odio, acoso sexual o violencia.',
        'Pedir u ofrecer algo contrario a la ley.',
        'Comprar reseñas, escribir reseñas falsas o presionar a alguien para que deje una buena.',
        'Enviar publicidad a quien no la pidió, o usar el teléfono o la dirección de alguien para otra cosa.',
        'Entrar a la fuerza en la plataforma, alterarla o copiar sus datos con robots.',
      ],
    },
    { id: 'reviews', title: 'Reseñas', text: 'Solo un cliente con una reserva terminada puede escribir una reseña, una vez por reserva y en un plazo de 60 días. Escribe lo que pasó de verdad. No pongas datos privados ni insultos. Cualquiera puede denunciar una reseña. Podemos ocultar una reseña que incumpla estas reglas. Las reseñas son la opinión de quien las escribe, no la nuestra.' },
    { id: 'content', title: 'Tus fotos y textos', text: 'Lo que pones aquí sigue siendo tuyo. Nos permites, gratis, guardarlo, mostrarlo y cambiar su tamaño o idioma para que la plataforma funcione, y mostrar páginas públicas y fotos de trabajos cuando presentamos BII LocalFinder. Cuando borras algo, dejamos de mostrarlo. Pon solo fotos y textos que puedas usar. Nuestro nombre, logotipo, diseño y software son nuestros. No los copies.' },
    { id: 'ai', title: 'El ayudante de IA', text: 'El ayudante de IA puede equivocarse. Comprueba los precios, las fechas y los nombres antes de aceptar algo. No puede reservar sin tu sí. La Política de privacidad dice a dónde van tus palabras.' },
    {
      id: 'problems',
      title: 'Cuando algo sale mal',
      items: [
        'Primero habla con la otra persona, en el chat si puedes.',
        'Si no basta, abre una disputa en la reserva. Nuestro equipo lee a las dos partes y mira las pruebas. Podemos proponer una solución y actuar sobre las cuentas, pero no somos un tribunal.',
        'Puedes denunciar a una persona o una página en cualquier momento. Si alguien está en peligro, llama primero a la policía.',
        'Siempre puedes acudir a un tribunal o a otra autoridad.',
      ],
    },
    { id: 'blocking', title: 'Cuando limitamos o cerramos una cuenta', text: 'Si alguien incumple estas reglas, engaña o pone a personas en riesgo, podemos ocultar una página, parar las reservas o cerrar la cuenta por un tiempo o para siempre. Miramos la gravedad y las pruebas. Si crees que nos equivocamos, escribe a {email} o llama al {phone}, y una persona lo revisará de nuevo. Puedes eliminar tu cuenta en cualquier momento en «Privacidad y datos».' },
    { id: 'responsibility', title: 'De qué somos responsables', text: 'Trabajamos para que la plataforma funcione y sea segura, pero no podemos prometer que funcione siempre ni que no tenga errores. No hacemos los trabajos, así que no somos responsables del trabajo, los actos o las promesas de clientes y proveedores, hasta donde la ley lo permite. Nada de esto quita los derechos que te da la ley, ni una responsabilidad que la ley no nos deja rechazar.' },
    { id: 'privacy', title: 'Tus datos', text: 'La Política de privacidad dice qué sabemos de ti, por qué, quién puede verlo y cómo borrarlo.' },
    { id: 'law', title: 'La ley', text: 'La ley de Ruanda se aplica a estas reglas, y deciden los tribunales de Ruanda. Si vives en otro país, conservas los derechos que su ley siempre te da. Si dos idiomas de esta página dicen cosas distintas, cuenta el texto en inglés.' },
    { id: 'changes', title: 'Cambios', text: 'Si cambiamos estas reglas, cambiamos la versión y la fecha de arriba. Si el cambio es importante, te lo decimos en tu cuenta antes de que empiece. Si no estás de acuerdo, puedes dejar de usar la plataforma y eliminar tu cuenta.' },
  ],
};

export default text;
