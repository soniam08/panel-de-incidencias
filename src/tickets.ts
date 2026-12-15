export const states = ['Abierta', 'En curso', 'Resuelta'] as const;
export const priorities = ['Urgente', 'Alta', 'Media', 'Baja'] as const;
export const areas = ['Producto', 'Accesibilidad', 'Operaciones', 'Contenido'] as const;
export type Status = typeof states[number];
export type Priority = typeof priorities[number];
export type Area = typeof areas[number];
export type TicketFields = { title: string; description: string; area: Area; status: Status; priority: Priority };
export type Ticket = TicketFields & { number: number; updated: number };
export type TicketBook = { next: number; tickets: Ticket[] };
const storageKey = 'sonia-mesa-de-soporte:v1';
export const ticketId = (n: number) => 'INC-' + String(n).padStart(4,'0');
export const date = new Intl.DateTimeFormat('es-ES',{dateStyle:'medium'});

const examples: TicketFields[] = [
  { title: 'El formulario no conserva los datos al retroceder', description: 'En el último paso del registro, al volver para corregir el correo se pierden los datos del formulario. Comprobar el flujo en escritorio y móvil.', area:'Producto',status:'Abierta',priority:'Urgente' },
  { title: 'El foco no vuelve al botón al cerrar el modal', description:'Probar con Tab y Esc. Al cerrar el diálogo, el foco debería volver al control que lo abrió.', area:'Accesibilidad',status:'En curso',priority:'Alta' },
  { title: 'Revisar el listado de pedidos en pantallas pequeñas', description:'La columna de referencia ocupa demasiado ancho a 360 px.', area:'Operaciones',status:'Abierta',priority:'Media' },
  { title: 'Actualizar el texto del aviso de mantenimiento', description:'Cambiar el mensaje de prueba por una frase que explique cuándo volver.', area:'Contenido',status:'Resuelta',priority:'Baja' },
  { title: 'El campo de correo no muestra el error al salir', description:'El aviso de formato debe mostrarse si el campo se ha editado y pierde el foco.', area:'Producto',status:'En curso',priority:'Alta' },
  { title: 'Falta contraste en las etiquetas desactivadas', description:'Revisar los tonos grises y conservar la distinción respecto a estados activos.', area:'Accesibilidad',status:'Abierta',priority:'Media' },
  { title: 'Añadir un mensaje cuando no hay resultados', description:'Si el filtro no devuelve filas, explicar cómo recuperar el listado.', area:'Operaciones',status:'Resuelta',priority:'Baja' },
  { title: 'Corregir el orden de tabulación en la ficha de cuenta', description:'El botón Guardar debe quedar después de los campos del formulario.', area:'Accesibilidad',status:'Resuelta',priority:'Media' },
];
function exampleBook(): TicketBook {
  return { next:109,tickets:examples.map((entry,i)=>({...entry,number:108-i,updated:Date.now()-i*86400000})) };
}
const typed = <T extends string>(choices: readonly T[], value: unknown): value is T => typeof value==='string' && choices.some(choice=>choice===value);
function isTicket(raw:unknown): raw is Ticket {
  if(typeof raw!=='object'||raw===null)return false;
  const x = raw as Partial<Ticket>;
  return typeof x.number==='number' && Number.isSafeInteger(x.number)&&x.number>0
    && typeof x.updated==='number'&&Number.isFinite(x.updated)&&x.updated>=0&&x.updated<8e15
    && typeof x.title==='string'&&x.title.trim().length>0
    && typeof x.description==='string'&&typed(areas,x.area)&&typed(states,x.status)&&typed(priorities,x.priority);
}
export function readTickets():TicketBook {
  try {
    const raw:unknown=JSON.parse(localStorage.getItem(storageKey)??'null');
    if(raw&&typeof raw==='object'&&'tickets' in raw&&Array.isArray(raw.tickets)) {
      const tickets=raw.tickets.filter(isTicket).filter((ticket,index,all)=>all.findIndex(t=>t.number===ticket.number)===index);
      const maximum=tickets.reduce((n,t)=>Math.max(n,t.number),100);
      return {tickets,next:'next' in raw&&typeof raw.next==='number'&&Number.isSafeInteger(raw.next)?Math.max(maximum+1,raw.next):maximum+1};
    }
  } catch { /* Reutiliza los datos ficticios si no hay almacenamiento disponible. */ }
  return exampleBook();
}
export function writeTickets(book:TicketBook):boolean {
  try {localStorage.setItem(storageKey,JSON.stringify(book));return true;} catch{return false;}
}
export const defaultFields:TicketFields={ title:'',description:'',area:'Producto',status:'Abierta',priority:'Media' };
export const normalize=(text:string)=>text.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim();
