/**
 * The homepage, the menus and the guide template in Spanish.
 *
 * Written for every Spanish-speaking country: "tú", and words understood on both
 * sides of the Atlantic. Quoted prompts work as they are: the AI reads Spanish.
 */
import { FREE_CLEAN_EXPORTS_PER_MONTH, PROJECT_PASS_AI_CREDITS, PROJECT_PASS_DAYS } from '@/lib/billing/offer'
import { FREE_PROJECT_LIMIT } from '@/lib/projects/format'
import type { SiteCopy } from '../en'
import { COMMERCIAL_USE, IS_IT_FREE, PASS_PRICE, PRO_PRICE } from './offer'

export const es: SiteCopy = {
  meta: {
    title: 'Animar SVG online gratis con IA | Reframe',
    description: 'Anima un SVG online y gratis con IA. Describe el movimiento con tus palabras o elige un estilo y exporta SVG animado, GIF, WebM o Lottie. Sin After Effects.',
    tagline: 'Animador de SVG gratuito con IA: escribe cómo debe moverse o elige un estilo y exporta SVG animado, GIF, WebM o Lottie.',
    category: 'Herramienta de animación SVG',
    requirements: 'Requiere JavaScript. Funciona en todos los navegadores modernos.',
    organization: 'Creadores de Reframe, el animador de SVG online de reframeo.com. Sin relación con otros productos llamados Reframe.',
    offers: {
      free: { name: 'Gratis', description: `Anima en el navegador sin cuenta. Una cuenta gratuita incluye ${FREE_CLEAN_EXPORTS_PER_MONTH} exportaciones al mes sin marca de agua, en cualquier formato.` },
      credits: { name: '25 créditos de IA', description: 'Pago único por 25 generaciones con IA. Los créditos no caducan.' },
      pass: { name: 'Project Pass', description: `Pago único. Exportaciones ilimitadas de un diseño durante ${PROJECT_PASS_DAYS} días, sin marca de agua.` },
      pro: { name: 'Pro', description: 'Mensual. Exportaciones ilimitadas sin marca de agua y 300 generaciones con IA al mes.' },
    },
    features: [
      'Animación con IA: describe el movimiento con tus palabras y la IA lo aplica',
      '35 estilos de animación listos para usar',
      'Exportar un SVG animado como GIF',
      'Exportar como vídeo WebM',
      'Exportar como Lottie JSON',
      'GIF con fondo transparente',
      'Calidad y fotogramas por segundo ajustables al exportar',
      'Sin escribir código',
      'Subida de SVG arrastrando el archivo',
      'Control de velocidad y suavizado',
      'Animación de partes concretas del dibujo',
      'Enlaces para compartir la animación',
    ],
    howToName: 'Cómo animar un SVG online con Reframe',
    howToDescription: 'Anima cualquier SVG con una frase para la IA o con un estilo ya hecho, y expórtalo.',
  },

  nav: {
    home: 'Inicio de Reframe', main: 'Principal', sections: 'Secciones', product: 'Producto', guides: 'Guías',
    menu: 'Menú', closeMenu: 'Cerrar el menú', editor: 'Abrir el editor', signIn: 'Entrar', seeHow: 'Mira cómo funciona',
    how: 'Cómo funciona', styles: 'Estilos', uses: 'Ejemplos', pricing: 'Precios',
    toLight: 'Cambiar al tema claro', toDark: 'Cambiar al tema oscuro',
    cards: {
      ai: 'Dilo y se mueve', styles: '35 estilos listos', formats: 'SVG, CSS, Lottie, GIF o WebM',
      measured: 'Cuatro formatos, medidos', figma: 'De Figma a un archivo animado',
    },
    groups: { animate: 'Animar', export: 'Exportar', compare: 'Comparar' },
  },

  footer: {
    line: 'Reframe da movimiento a tus SVG, en el navegador.',
    all: 'Todas las guías', about: 'Acerca de (en inglés)', contact: 'Contacto', privacy: 'Privacidad (en inglés)', terms: 'Términos (en inglés)', languages: 'Idiomas',
  },

  start: {
    title: 'Anima cualquier SVG con una frase',
    lead: 'Para diseñadores y desarrolladores que necesitan animaciones sin After Effects. Di cómo debe moverse y exporta un GIF, WebM, Lottie o SVG animado.',
    promptLabel: 'Describe cómo debe moverse tu SVG',
    placeholder: 'Describe el movimiento, por ejemplo: dibuja el logo y luego rellénalo de color',
    drop: 'O arrastra un SVG aquí', next: 'Ahora elige el SVG que quieres animar',
    upload: 'Subir un SVG', choose: 'Elegir SVG y animar',
    note: `Gratis y sin cuenta para probarlo. Con una cuenta gratuita, ${FREE_CLEAN_EXPORTS_PER_MONTH} exportaciones al mes sin marca de agua. El editor está en inglés, pero la IA te entiende en español.`,
    dropping: 'Suéltalo para abrirlo en el editor',
    samples: 'Animaciones de ejemplo', openSample: 'Abrir la animación «{name}» en el editor', open: 'Abrir',
    tooLarge: 'El archivo es demasiado grande. El límite es de 50 MB.', notSvg: 'El archivo debe ser un SVG (.svg)',
  },

  samples: {
    bloom: 'Logo de flor', hey: 'Letras «hey»', loader: 'Cargador de anillos', planet: 'Planeta con anillos', payment: 'Pago sin contacto', jelly: 'Medusa',
    buddy: 'Personaje que saluda', layers: 'Capas apiladas', toggle: 'Interruptor de noche', sunrise: 'Amanecer en el desierto', player: 'Reproductor de música', poster: 'Póster en movimiento',
  },

  film: {
    title: '¿Cómo se anima un SVG?',
    strong: 'Así.', lead: 'Un dibujo, dos frases y un clic en un brazo.',
    note: 'Grabado en el editor de Reframe, que está en inglés, con las respuestas reales de la IA. Solo hemos cortado las esperas.',
    name: 'Cómo animar un SVG con IA en Reframe',
    description: 'Un personaje cobra vida en el editor de Reframe: se añade el SVG, se pide un salto y un parpadeo, se hace clic en el brazo para que salude, se elige un color de fondo y un formato de exportación.',
    play: 'Reproducir el vídeo', pause: 'Pausar el vídeo',
    chapters: {
      add: { title: 'Añade tu SVG', text: 'Arrastra un logo, un icono o una ilustración.' },
      describe: { title: 'Di cómo se mueve', text: '«Salta de alegría y parpadea, en bucle». La IA anima las partes correctas.' },
      part: { title: 'Cambia una parte', text: 'Haz clic en el brazo y pide que salude. Lo demás se queda igual.' },
      look: { title: 'Ajusta el aspecto', text: 'Elige un fondo, cambia colores, ajusta la velocidad y el suavizado.' },
      export: { title: 'Expórtalo', text: 'Elige GIF, WebM, Lottie, CSS o SVG animado, o comparte un enlace.' },
    },
  },

  what: {
    title: '¿Qué es Reframe?',
    text: 'Reframe es un animador de SVG online, gratuito y con IA. Añades un logo, un icono o una ilustración, dices cómo debe moverse y lo exportas como GIF, WebM, Lottie, CSS o SVG animado. Funciona en el navegador, sin código y sin instalar nada.',
  },

  features: {
    title: 'Pídelo y luego hazlo tuyo',
    say: {
      title: 'Dilo con tus palabras',
      text: 'Describe el movimiento como se lo contarías a un compañero de trabajo. La IA lee las formas de tu archivo y mueve las que le indicas.',
      points: [['Sigue pidiendo', 'Pide cambios, o que sea más tranquilo o más animado.'], ['Vuelve atrás', 'Cada respuesta se guarda como una versión.']],
      asked: 'Salta de alegría y parpadea, en bucle',
      answered: 'El personaje salta en el sitio, se aplasta un poco al caer y parpadea con los dos ojos, una y otra vez.',
    },
    part: {
      title: 'Cambia una parte y deja el resto',
      text: 'Haz clic en un brazo, una letra o un icono y di qué debe hacer. Lo que ya te gustaba se sigue moviendo igual.',
      points: [['Elige sobre el dibujo', 'Mantén pulsada la tecla Mayús para elegir varias partes.'], ['Entra en los grupos', 'Haz doble clic para llegar a lo que hay dentro.']],
      name: 'Brazo derecho',
      asked: 'Que salude con la mano',
      answered: 'El brazo derecho saluda desde el hombro y luego vuelve a su sitio.',
    },
    tune: {
      title: 'Afínalo a mano',
      text: 'Todas las animaciones tienen controles de verdad. Estos tres funcionan: pruébalos.',
      points: [['Movimiento', 'Duración, retardo, repetición, dirección y suavizado.'], ['Diseño', 'Fondo, márgenes y todos los colores del archivo.']],
      duration: 'Duración', easing: 'Suavizado', background: 'Fondo',
      smooth: 'Suave', spring: 'Rebote', linear: 'Lineal',
      lime: 'Lima', lilac: 'Lila', pink: 'Rosa', cream: 'Crema',
    },
  },

  details: {
    title: 'Los detalles, bien hechos',
    colour: { name: 'Todos los colores', text: 'Cambia cualquier color o degradado del archivo sin volver a Figma.' },
    gif: { name: 'GIF transparentes', text: 'Quita el fondo y coloca la animación en cualquier página o diapositiva.' },
    lottie: { name: 'Lottie sin sorpresas', text: 'Mira qué efectos se perderían antes de descargar el archivo.' },
    link: { name: 'Comparte un enlace', text: 'Envía a tu cliente la versión en movimiento. El enlace dura 7 días.' },
    projects: { name: 'Proyectos guardados', text: 'Entra en tu cuenta y sigue donde lo dejaste.' },
    private: { name: 'Tus archivos son tuyos', text: 'Sin cuenta, no guardamos ninguna copia tras la revisión de seguridad.' },
  },

  styles: {
    title: 'O empieza con 35 estilos listos',
    strong: 'Sin escribir nada.', lead: 'Elige un estilo y se abre en el editor.',
    label: 'Grupos de estilos', open: 'Abrir el estilo {name} en el editor',
    own: 'O describe el tuyo', ownText: 'La IA lo crea para tu dibujo.',
    sets: { Logo: 'Logos', Icon: 'Iconos', Illustration: 'Ilustraciones', UI: 'Interfaz' },
  },

  uses: {
    title: '¿Qué puedes animar?',
    bloom: { title: 'Logos', text: 'Para la cabecera de una web, un vídeo o una pantalla de carga.', prompt: 'Gira despacio mientras los pétalos respiran', link: 'Animar un logo' },
    loader: { title: 'Animaciones de carga', text: 'Spinners nítidos a cualquier tamaño.', prompt: 'Gira cada anillo a su ritmo, sin parar', link: 'Crear una animación de carga' },
    toggle: { title: 'Iconos', text: 'Pequeños gestos que muestran qué ha cambiado.', prompt: 'Desliza la luna y convierte la noche en día', link: 'Animar un icono' },
    payment: { title: 'Momentos de producto', text: 'Pantallas de éxito y de bienvenida, en Lottie para tu app.', prompt: 'Acerca la tarjeta al lector y que aparezca la marca de pagado', link: 'Exportar a Lottie' },
    jelly: { title: 'Personajes e ilustraciones', text: 'Cada parte se mueve por su cuenta y el dibujo cobra vida.', prompt: 'Flota arriba y abajo mientras se mecen los tentáculos', link: 'Animar con IA' },
    poster: { title: 'Presentaciones y redes', text: 'GIF para una presentación, un correo o un chat.', prompt: 'Estira las líneas una tras otra, como una ola', link: 'Crear un GIF' },
  },

  formats: {
    title: '¿En qué formato conviene exportar?',
    strong: 'SVG animado para páginas web, Lottie para apps.', lead: 'GIF para correos y presentaciones, WebM donde se reproduzca vídeo.',
    columns: { format: 'Formato', best: 'Ideal para', keeps: 'Qué conserva', know: 'Conviene saber' },
    svg: { name: 'SVG animado', best: 'Páginas web', keeps: 'Todos los efectos, nítido a cualquier tamaño', know: 'Se añade con una etiqueta de imagen normal' },
    css: { name: 'CSS y HTML', best: 'El código de tu propia web', keeps: 'Todos los efectos, nítido a cualquier tamaño', know: 'Sin scripts, y no se mueve para quien prefiere menos movimiento' },
    lottie: { name: 'Lottie', best: 'Apps y webs con un reproductor Lottie', keeps: 'Movimiento, escala, rotación y transparencia', know: 'Ves qué se perderá antes de descargar' },
    gif: { name: 'GIF', best: 'Correo, chat y presentaciones', keeps: 'Todos los efectos, en píxeles', know: 'Puede tener fondo transparente' },
    webm: { name: 'WebM', best: 'Webs y redes sociales', keeps: 'Todos los efectos, en vídeo', know: 'Suele pesar menos que un GIF' },
    more: 'Mira las mismas animaciones medidas en cuatro formatos',
  },

  pricing: {
    titleLines: ['Crear es gratis.', 'Paga cuando necesites\u00a0más.'],
    free: { name: 'Gratis', price: '0 USD', per: 'Sin cuenta para empezar', action: 'Empezar gratis',
      points: ['Todos los estilos y ajustes', `${FREE_CLEAN_EXPORTS_PER_MONTH} exportaciones al mes sin marca de agua, con cuenta gratuita`, `${FREE_PROJECT_LIMIT} proyectos guardados`] },
    pass: { name: 'Project Pass', price: PASS_PRICE, per: 'Una vez, para un diseño', action: 'Comprar el pase',
      points: [`Exportaciones ilimitadas durante ${PROJECT_PASS_DAYS} días`, `${PROJECT_PASS_AI_CREDITS} generaciones con IA`, 'No se renueva'] },
    pro: { name: 'Pro', price: PRO_PRICE, per: 'Al mes, cancela cuando quieras', action: 'Pasar a Pro',
      points: ['Exportaciones ilimitadas de cualquier diseño', '300 generaciones con IA al mes', 'Proyectos guardados sin límite'] },
  },

  faqTitle: 'Preguntas frecuentes',
  faqs: [
    ['¿Se puede animar un SVG con IA?', 'Sí. Describe el movimiento con tus palabras, por ejemplo «haz que el logo entre rebotando despacio», y la IA anima las partes del dibujo. Después puedes pedir cambios, hacer clic en una parte para cambiar solo esa o ajustar los controles a mano.'],
    ['¿Reframe es gratis?', IS_IT_FREE],
    ['¿Necesito After Effects o saber programar para animar un SVG?', 'No. Todo ocurre en el navegador, con una frase o con un estilo de un clic. No hay nada que instalar ni código que escribir.'],
    ['¿En qué formatos puedo exportar la animación?', 'SVG animado, CSS con su HTML, GIF (también con fondo transparente), vídeo WebM y Lottie JSON. En GIF y WebM puedes ajustar la calidad y los fotogramas por segundo.'],
    ['¿Cómo convierto un SVG en un archivo Lottie?', 'Abre el SVG en Reframe, anímalo con una frase o un estilo y elige Lottie al exportar. Obtienes un archivo Lottie JSON estándar. Algunos efectos, como el desenfoque y el dibujo de líneas, no pasan a Lottie, y Reframe te los indica antes de descargar.'],
    ['¿Puedo animar solo una parte del SVG?', 'Sí. Haz clic en esa parte del dibujo y di qué debe hacer. Funciona mejor si el SVG mantiene sus formas separadas, porque un dibujo unido en un solo trazado se mueve como una pieza.'],
    ['¿Qué archivos SVG funcionan?', 'Cualquier SVG vectorial de hasta 50 MB, también los de Figma, Illustrator, Inkscape y Canva. Convierte antes las fotos e imágenes incrustadas en formas vectoriales, porque Lottie las deja fuera.'],
    ['¿El editor está en español?', 'Todavía no: los menús y botones están en inglés. A la IA sí puedes escribirle en español, y todo lo que exportas funciona en cualquier idioma.'],
    ['¿Puedo usar las animaciones con fines comerciales?', COMMERCIAL_USE],
    ['¿Reframe guarda mis archivos?', 'Solo si tú quieres. Sin cuenta no se guarda ninguna copia después de revisar el archivo. Si entras en tu cuenta, tus proyectos se guardan en ella, y un enlace para compartir conserva la animación 7 días.'],
    ['¿Funciona en el móvil?', 'Sí. En el móvil, los estilos y los ajustes se abren en paneles bajo el dibujo, y puedes pellizcar para ampliar. En un ordenador tienes más espacio y atajos de teclado. Los enlaces para compartir y todo lo que exportas se ven en cualquier dispositivo.'],
  ],

  closing: { title: '¿Qué vas a poner en movimiento?', action: 'Animar un SVG', note: 'Gratis y sin cuenta para probarlo.' },

  guide: {
    breadcrumb: 'Ruta de navegación', home: 'Inicio', watch: 'Verlo en acción', updated: 'Actualizado el',
    art: '{name}, animación hecha en Reframe', related: 'Sigue leyendo',
    sources: 'Datos de {about} comprobados el {date} en:', sourcesNote: 'Los planes y funciones cambian, así que mira su web antes de decidir.',
  },
}
