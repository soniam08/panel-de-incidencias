import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { App as AntApp, Badge, Button, ConfigProvider, Drawer, Empty, Form, Input, Modal, Select, Table, Tag } from 'antd';
import type { TableColumnsType } from 'antd';
import esES from 'antd/locale/es_ES';
import {
  AppstoreOutlined, CheckCircleOutlined, ClockCircleOutlined, FilterOutlined,
  InboxOutlined, PlusOutlined, SearchOutlined, WarningOutlined, EditOutlined, DeleteOutlined,
} from '@ant-design/icons';
import 'antd/dist/reset.css';
import './style.css';
import {
  areas, date, defaultFields, normalize, priorities, readTickets, states, ticketId, writeTickets,
} from './tickets';
import type { Area, Priority, Status, Ticket, TicketFields } from './tickets';

const priorityWeight:Record<Priority,number>={Urgente:4,Alta:3,Media:2,Baja:1};
const swatches:Record<Status,string>={'Abierta':'blue','En curso':'gold','Resuelta':'green'};
const urgentColor:Record<Priority,string>={Urgente:'volcano',Alta:'orange',Media:'cyan',Baja:'default'};
const makeOptions=<T extends string>(choices:readonly T[])=>choices.map(value=>({value,label:value}));

function Desk(){
  const {message}=AntApp.useApp();
  const [book,setBook]=useState(readTickets);
  const [query,setQuery]=useState('');
  const [status,setStatus]=useState<Status>();
  const [priority,setPriority]=useState<Priority>();
  const [area,setArea]=useState<Area>();
  const [page,setPage]=useState(1);
  const [editor,setEditor]=useState<{ticket?:Ticket}|null>(null);
  const [deleting,setDeleting]=useState<Ticket|null>(null);
  const [notice,setNotice]=useState('');
  const [form]=Form.useForm<TicketFields>();
  const subjectRef=useRef<React.ComponentRef<typeof Input>>(null);
  const trigger=useRef<HTMLElement|null>(null);
  const newButton=useRef<HTMLButtonElement>(null);
  const errorStorage=useRef(false);
  const visible=useMemo(()=>{
    const term=normalize(query);
    return book.tickets.filter(t=>
      (!status||t.status===status)&&(!priority||t.priority===priority)&&(!area||t.area===area)&&
      (!term||normalize([ticketId(t.number),t.title,t.description,t.area].join(' ')).includes(term))
    );
  },[book.tickets,query,status,priority,area]);
  const inProgress=book.tickets.filter(t=>t.status==='En curso').length;
  const urgent=book.tickets.filter(t=>t.priority==='Urgente'&&t.status!=='Resuelta').length;
  const done=book.tickets.filter(t=>t.status==='Resuelta').length;
  const hasFilters=Boolean(query||status||priority||area);
  useEffect(()=>{
    const saved=writeTickets(book);
    if(!saved&&!errorStorage.current){
      errorStorage.current=true;
      void message.warning('El navegador no permite guardar. Los cambios se mantienen solo en esta sesión.');
    }
  },[book,message]);

  function openEditor(ticket?:Ticket) {
    trigger.current=document.activeElement instanceof HTMLElement ? document.activeElement:null;
    form.setFieldsValue(ticket??defaultFields);
    setEditor(ticket?{ticket}:{});
  }
  function returnFocus(){
    requestAnimationFrame(()=>{
      if(trigger.current?.isConnected) trigger.current.focus();
      else newButton.current?.focus();
    });
  }
  function save(fields:TicketFields){
    if(!editor)return;
    const trimmed={...fields,title:fields.title.trim(),description:fields.description.trim()};
    if(!trimmed.title)return;
    const current=editor.ticket;
    if(current){
      setBook(prev=>({...prev,tickets:prev.tickets.map(t=>t.number===current.number?{...t,...trimmed,updated:Date.now()}:t)}));
    }else{
      setBook(prev=>({next:prev.next+1,tickets:[{...trimmed,number:prev.next,updated:Date.now()},...prev.tickets]}));
      setQuery('');setStatus(undefined);setPriority(undefined);setArea(undefined);setPage(1);
    }
    const text=current?'Incidencia actualizada.':'Incidencia creada.';
    setNotice(text);
    void message.success(text);
    setEditor(null);
  }
  function confirmDelete(){
    if(!deleting)return;
    const number=deleting.number;
    setBook(prev=>({...prev,tickets:prev.tickets.filter(t=>t.number!==number)}));
    setPage(1);
    setDeleting(null);
    const text=ticketId(number)+' eliminada.';
    setNotice(text);
    void message.success(text);
  }
  const columns:TableColumnsType<Ticket>=[
    {title:'Incidencia',key:'subject',width:335,render:(_,t)=>(
      <div className="subject"><span className="ticket-id">{ticketId(t.number)}</span>
      <button className="subject-link" type="button" onClick={()=>openEditor(t)}>{t.title}</button></div>
    )},
    {title:'Estado',dataIndex:'status',key:'status',width:116,render:(value:Status)=><Tag color={swatches[value]}>{value}</Tag>},
    {title:'Prioridad',dataIndex:'priority',key:'priority',width:116,sorter:(a,b)=>priorityWeight[a.priority]-priorityWeight[b.priority],render:(value:Priority)=><Tag color={urgentColor[value]}>{value}</Tag>},
    {title:'Área',dataIndex:'area',key:'area',width:119},
    {title:'Actualizada',dataIndex:'updated',key:'updated',width:134,sorter:(a,b)=>a.updated-b.updated,render:(value:number)=>date.format(value)},
    {title:'Acciones',key:'actions',width:107,render:(_,t)=>(
      <div className="row-actions">
        <Button type="text" icon={<EditOutlined/>} aria-label={'Editar '+ticketId(t.number)} title="Editar" onClick={()=>openEditor(t)}/>
        <Button type="text" danger icon={<DeleteOutlined/>} aria-label={'Eliminar '+ticketId(t.number)} title="Eliminar" onClick={()=>{
          trigger.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
          setDeleting(t);
        }}/>
      </div>
    )},
  ];
  const stats=[
    {name:'Incidencias',value:book.tickets.length,icon:<InboxOutlined/>,className:'all',blurb:'Total registradas'},
    {name:'En curso',value:inProgress,icon:<ClockCircleOutlined/>,className:'doing',blurb:'En seguimiento'},
    {name:'Urgentes',value:urgent,icon:<WarningOutlined/>,className:'urgent',blurb:'Sin resolver'},
    {name:'Resueltas',value:done,icon:<CheckCircleOutlined/>,className:'done',blurb:'Cerradas'},
  ];
  return <div className="desk">
    <a className="skip" href="#incidencias">Saltar a incidencias</a>
    <aside className="rail">
      <div className="rail-brand"><span className="rail-icon"><AppstoreOutlined/></span><div><strong>Panel de incidencias</strong><small>Espacio de trabajo</small></div></div>
      <nav aria-label="Navegación del panel"><span className="rail-label">GESTIÓN</span><a className="rail-link" href="#incidencias" aria-current="location"><InboxOutlined/> Incidencias</a></nav>
      <div className="rail-foot"><span className="rail-demo"><i/> DEMOSTRACIÓN</span></div>
    </aside>
    <main>
      <div className="top"><div><span>Soporte</span><b aria-hidden="true">/</b><strong>Incidencias</strong></div><Badge color="#8195b9" text="Datos ficticios"/></div>
      <div className="workspace">
      <header className="page-title"><div><p className="eyebrow">OPERACIONES · SOPORTE INTERNO</p><h1>Incidencias</h1><p>Registra, organiza y da seguimiento a los tickets del equipo.</p></div>
      <Button ref={newButton} type="primary" icon={<PlusOutlined/>} onClick={()=>openEditor()}>Nueva incidencia</Button></header>
      <div className="stats" aria-label="Resumen de incidencias">{stats.map(s=><section className="metric" key={s.name}><div className={'stat-symbol '+s.className} aria-hidden="true">{s.icon}</div><div><p>{s.name}</p><strong>{s.value}</strong><span>{s.blurb}</span></div></section>)}</div>
      <section className="records" id="incidencias" aria-labelledby="table-heading">
      <div className="records-top"><div><h2 id="table-heading">Listado de incidencias</h2><p>{visible.length} {visible.length===1?'resultado':'resultados'}</p></div><span className="local-note">Guardado en este navegador</span></div>
      <div className="filters" aria-label="Filtros de incidencias">
        <Input aria-label="Buscar incidencias" placeholder="Buscar por asunto o número…" prefix={<SearchOutlined/>} value={query} allowClear onChange={e=>{setQuery(e.target.value);setPage(1);}}/>
        <Select aria-label="Filtrar por estado" value={status} onChange={(v:Status|undefined)=>{setStatus(v);setPage(1);}} placeholder="Estado" allowClear options={makeOptions(states)}/>
        <Select aria-label="Filtrar por prioridad" value={priority} onChange={(v:Priority|undefined)=>{setPriority(v);setPage(1);}} placeholder="Prioridad" allowClear options={makeOptions(priorities)}/>
        <Select aria-label="Filtrar por área" value={area} onChange={(v:Area|undefined)=>{setArea(v);setPage(1);}} placeholder="Área" allowClear options={makeOptions(areas)}/>
        {hasFilters&&<Button icon={<FilterOutlined/>} onClick={()=>{setQuery('');setStatus(undefined);setPriority(undefined);setArea(undefined);setPage(1);}}>Limpiar filtros</Button>}
      </div>
      <div className="table-holder" role="region" aria-label="Tabla de incidencias, se puede desplazar horizontalmente" tabIndex={0}>
        <Table<Ticket> columns={columns} dataSource={visible} rowKey="number" scroll={{x:927}}
          locale={{emptyText:<Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={hasFilters?'No hay incidencias que coincidan con los filtros.':'Aún no hay incidencias.'}/>}}
          pagination={{current:page,pageSize:6,onChange:setPage,showSizeChanger:false,hideOnSinglePage:true}}/>
      </div>
      </section>
      <p className="sr-only" role="status">{notice}</p>
      </div>
    </main>
    <Drawer forceRender title={editor?.ticket?'Editar '+ticketId(editor.ticket.number):'Nueva incidencia'} open={editor!==null}
      onClose={()=>setEditor(null)} afterOpenChange={open=>{if(open)subjectRef.current?.focus();else returnFocus();}}
      size={496}
      extra={<div className="drawer-actions"><Button onClick={()=>setEditor(null)}>Cancelar</Button><Button type="primary" htmlType="submit" form="ticket-editor">Guardar incidencia</Button></div>}>
      <p className="drawer-description">Recoge el contexto necesario para que otra persona pueda dar seguimiento al ticket.</p>
      <Form<TicketFields> form={form} id="ticket-editor" layout="vertical" onFinish={save} initialValues={defaultFields}>
        <Form.Item name="title" label="Asunto" rules={[{required:true,whitespace:true,message:'Escribe el asunto de la incidencia.'}]}><Input ref={subjectRef} maxLength={120} placeholder="Ej.: El formulario no guarda los datos"/></Form.Item>
        <Form.Item name="description" label="Descripción"><Input.TextArea rows={5} maxLength={1200} showCount placeholder="Qué ocurrió, dónde y qué se esperaba"/></Form.Item>
        <div className="form-grid">
          <Form.Item name="area" label="Área" rules={[{required:true}]}><Select options={makeOptions(areas)}/></Form.Item>
          <Form.Item name="priority" label="Prioridad" rules={[{required:true}]}><Select options={makeOptions(priorities)}/></Form.Item>
        </div>
        <Form.Item name="status" label="Estado" rules={[{required:true}]}><Select options={makeOptions(states)}/></Form.Item>
      </Form>
    </Drawer>
    <Modal title="Eliminar incidencia" open={deleting!==null} okText="Eliminar" cancelText="Cancelar" okButtonProps={{danger:true}} onOk={confirmDelete} onCancel={()=>setDeleting(null)} afterClose={returnFocus}>
      <p>Se eliminará <strong>{deleting?ticketId(deleting.number):''}</strong>{deleting?': '+deleting.title:''}. Esta acción no se puede deshacer.</p>
    </Modal>
  </div>;
}

const root=document.getElementById('root');
if(root)createRoot(root).render(
  <ConfigProvider locale={esES} theme={{token:{colorPrimary:'#315fa1',borderRadius:9,colorText:'#1f3048',colorBorder:'#d4deeb',colorBgContainer:'#ffffff',fontFamily:'system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',controlHeight:40},components:{Table:{headerBg:'#f5f8fc',headerColor:'#50627d',borderColor:'#e4e9f2',rowHoverBg:'#f6f9fd',cellPaddingBlock:12},Tag:{defaultBg:'#f0f3f8',defaultColor:'#3c516f'},Drawer:{footerPaddingBlock:13}}}}>
    <AntApp><Desk/></AntApp>
  </ConfigProvider>
);
