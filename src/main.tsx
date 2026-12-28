import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {TabBar,Button} from 'glisse'
import {House,ClipboardCheck,ChartNoAxesCombined,Settings2} from 'lucide-react'
import {type Journal,local} from './model'
import {load,save} from './storage'
import {app,type Page} from './shared'
import {Home,Statistics} from './Overview'
import {Settings,People,Terms} from './Settings'
import {Attendance,HistoryPage} from './Attendance'
import {useAdaptiveGlass} from './motion'
import './style.css'

const tabs=[
 {value:'home',label:'Главная',icon:<House/>},
 {value:'attendance',label:'Посещаемость',icon:<ClipboardCheck/>},
 {value:'stats',label:'Статистика',icon:<ChartNoAxesCombined/>},
 {value:'settings',label:'Настройки',icon:<Settings2/>}]
const screens={home:Home,attendance:Attendance,stats:Statistics,settings:Settings,history:HistoryPage,people:People,terms:Terms}
const html=document.documentElement
type Route={page:Page;person?:string}
function App({initial}:{initial:Journal}){
 const [j,set]=useState(initial),latest=useRef(initial),[error,fail]=useState(''),[pending,busy]=useState(false)
 const [today,time]=useState(local()),[day,select]=useState(today)
 const [stack,setStack]=useState<Route[]>([{page:'home'}])
 const [dir,direction]=useState(1)
 const {page,person}=stack.at(-1)!,Screen=screens[page],style=j.style
 const tab=stack[0].page
 const [ready,upgrade]=useState(false),[offlineWarning,warn]=useState(false)
 const queue=useRef(Promise.resolve())
 function update(next:Journal){
 if(error)return
 const changed={...next,revision:latest.current.revision+1}
 latest.current=changed;set(changed);busy(true)
 queue.current=queue.current.then(()=>save(changed))
 queue.current.then(()=>{if(latest.current===changed)busy(false)},e=>fail(e.message?.includes('окне')?e.message:'Не удалось сохранить данные. Проверьте свободное место.'))
 }
 function go(page:Page,person?:string){
 const next=tabs.findIndex(t=>t.value===page)
 const nested=next<0||!!person
 direction(nested||next>=tabs.findIndex(t=>t.value===tab)?1:-1)
 setStack(nested?[...stack,{page,person}]:[{page}])
 window.scrollTo(0,0)
 }
 function back(){direction(-1);setStack(stack.slice(0,-1));window.scrollTo(0,0)}
 function choose(d:string){select(d);if(page!=='attendance')go('attendance')}
 useAdaptiveGlass(style.glass,style.strength)
 useLayoutEffect(()=>{
 const system=matchMedia('(prefers-color-scheme: dark)')
 function sync(){
 html.dataset.theme=style.theme==='system'?(system.matches?'dark':'light'):style.theme
 html.dataset.motion=style.motion?'on':'off'
 html.style.setProperty('--accent',style.accent)
 html.style.fontSize=style.font+'%'
 document.querySelector('meta[name=theme-color]')!.setAttribute('content',html.dataset.theme==='dark'?'#112647':'#dfedff')
 }
 sync(); system.addEventListener('change',sync);return ()=>system.removeEventListener('change',sync)
 },[style])
 useEffect(()=>{
 const check=()=>{
 const now=local()
 if(now!==today){if(day===today)select(now);time(now)}
 }
 const timer=setInterval(check,30000)
 document.addEventListener('visibilitychange',check)
 return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',check)}
 },[day,today])
 useEffect(()=>{
 function refresh(){if(!document.hidden)load().then(newer=>{if(newer.revision>latest.current.revision)location.reload()}).catch(()=>{})}
 document.addEventListener('visibilitychange',refresh)
 if(import.meta.env.PROD&&'serviceWorker' in navigator){
 const sw=navigator.serviceWorker
 sw.register('./sw.js',{updateViaCache:'none'}).then(reg=>{
 const check=()=>{if(reg.waiting&&sw.controller)upgrade(true)}
 check()
 reg.addEventListener('updatefound',()=>reg.installing?.addEventListener('statechange',check))
 }).catch(()=>warn(true))
 }
 return ()=>document.removeEventListener('visibilitychange',refresh)
 },[])
 function vibrate(){
 if(!style.haptic)return
 if(navigator.vibrate)navigator.vibrate(8)
 else if(/iPhone|iPad/.test(navigator.userAgent)){
 const input=document.createElement('input')
 input.type='checkbox';input.setAttribute('switch','');input.hidden=true
 document.body.append(input);input.click();input.remove()
 }
 }
 return <app.Provider value={{j,update,today,day,choose,go,back,person}}>
 <div className={'shell '+page} onClickCapture={e=>{if((e.target as Element).closest('button,[role=button],.lg-tab'))vibrate()}}>
 <div className="sky" aria-hidden="true"><img src="./campus.svg" data-glisse-backdrop="" alt=""/></div>
 <main key={page+(person??'')} className={dir>0?'forward':'backward'}>
 <Screen/>
 </main>
 <nav aria-label="Разделы"><TabBar items={tabs} value={tab} onValueChange={v=>go(v as Page)}/></nav>
 {(error||ready||offlineWarning)&&<div className="notice" role="alert">{error||(offlineWarning?'Нет офлайн-копии. Подключитесь к сети.':'Доступно обновление')}
 <Button disabled={pending&&!error} onClick={async()=>{if(error||offlineWarning){location.reload();return}
 const reg=await navigator.serviceWorker.getRegistration()
 navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true})
 reg?.waiting?.postMessage('activate')
 }}>Обновить</Button></div>}
 </div></app.Provider>
}
const root=createRoot(document.getElementById('root')!)
load().then(initial=>root.render(<App initial={initial}/>)).catch(()=>root.render(<div className="empty"><h2>Хранилище недоступно</h2><p>Разрешите хранение данных сайта в браузере и повторите попытку. Старые записи не удалены.</p><Button onClick={()=>location.reload()}>Повторить</Button></div>))
