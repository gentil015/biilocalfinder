import type { LegalText } from '../legal-text';

const text: LegalText = {
  title: 'Usa BII LocalFinder en Claude',
  intro: 'Pide a Claude que busque un fontanero, compare precios o mire tu reserva. Usa los proveedores y precios reales de BII LocalFinder.',
  updated: 'Última actualización',
  date: '1 de enero de 2027',
  contents: 'En esta página',
  language: 'Leer en',
  write: 'Escríbenos',
  sections: [
    {
      id: 'can',
      title: 'Qué puedes hacer',
      items: [
        'Buscar y comparar proveedores en Ruanda por servicio, lugar, precio, valoración y días de trabajo. No necesitas cuenta.',
        'Con tu cuenta de BII: ver tus reservas, pedir un precio, ver las respuestas y cancelar.',
        'Obtener el teléfono de un proveedor mientras tienes un trabajo abierto con él.',
      ],
      after: 'Escribes a Claude con tus palabras. Claude hace la búsqueda.',
    },
    {
      id: 'connect',
      title: 'Conectar Claude',
      items: [
        'Abre Claude en un ordenador o en claude.ai.',
        'Ve a Configuración, luego Conectores, luego Añadir conector personalizado.',
        'Escribe BII LocalFinder como nombre y esta dirección: {address}',
        'En un chat, pulsa +, luego Conectores, y activa BII LocalFinder.',
        'Cuando preguntes por tus reservas, Claude muestra un botón para entrar. Entra en BII LocalFinder y pulsa Conectar.',
      ],
      after: 'Claude puede cambiar sus menús. Si el tuyo es distinto, busca «Conectores» en la configuración. En una cuenta de empresa, quizá el dueño tenga que añadirlo primero.',
    },
    {
      id: 'ask',
      title: 'Cosas que puedes pedir',
      items: [
        '«Búscame un fontanero en Kigali. La tubería de mi cocina gotea.»',
        '«Compara los dos primeros fotógrafos para una boda.»',
        '«Pide a esta limpiadora un precio para el sábado a las 9. Vivo en Remera.»',
        '«¿Han respondido con un precio?»',
        '«Cancela mi trabajo de pintura. Nos hemos mudado.»',
      ],
    },
    {
      id: 'book',
      title: 'Cómo funciona la reserva',
      items: [
        'Claude te muestra el proveedor, el servicio, el día y el lugar. No se envía nada antes de tu sí.',
        'El proveedor recibe tu solicitud y responde con un precio.',
        'Claude muestra el precio y un enlace. Lo aceptas en nuestra web. Solo entonces es una reserva.',
        'Pagas directamente al proveedor. Claude no puede aceptar un precio ni pagar.',
      ],
      after: 'También te enviamos los mensajes de siempre, para que sepas lo que se envió en tu nombre.',
    },
    {
      id: 'data',
      title: 'Tus datos',
      items: [
        'Claude nunca recibe tu contraseña. Recibe una llave que solo abre estas cosas.',
        'Lo que Claude lee en tu cuenta va a Anthropic, la empresa que hace Claude, con sus propias reglas.',
        'Puedes terminar la conexión en Cuenta, luego Asistentes de IA conectados. Se para al momento.',
        'Una contraseña nueva también termina todas las conexiones.',
      ],
      after: 'Más información en nuestra Política de privacidad, en «El ayudante de IA».',
    },
    {
      id: 'problems',
      title: 'Cuando no funciona',
      items: [
        'Claude no encuentra a nadie: prueba una ciudad más grande cerca u otra palabra. En algunos lugares aún no se ha unido nadie.',
        'Claude te pide entrar otra vez: es normal tras mucho tiempo, tras una contraseña nueva, o cuando necesita hacer más que antes.',
        '«No conocemos este asistente»: quita el conector en Claude y añádelo otra vez.',
        'Demasiadas llamadas («Too many calls»): espera una hora o usa la web.',
      ],
      after: 'La IA puede equivocarse. Revisa los detalles antes de decir que sí.',
    },
    {
      id: 'others',
      title: 'Otros asistentes de IA',
      text: 'La misma dirección sigue el estándar abierto MCP. La hemos hecho pensando en Claude. Otros asistentes pueden buscar con ella, pero no prometemos que entrar en la cuenta funcione allí.',
    },
    {
      id: 'help',
      title: 'Ayuda',
      text: 'Escribe a {email} o llama al {phone}. Dinos qué pediste y qué viste. Nunca envíes tu contraseña.',
    },
  ],
};

export default text;
