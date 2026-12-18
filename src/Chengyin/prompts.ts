interface Prompt {
  title?: string
  message: string
  confirmButtonText?: string
  cancelButtonText?: string
  danger?: boolean
  icon?: string
  single?: boolean
}
type Request = Prompt & { finish: (value:boolean|undefined)=>void }
const queue: Request[] = []
const listeners = new Set<()=>void>()
const publish = () => listeners.forEach(listener=>listener())
export const subscribe = (listener:()=>void) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
export const current = () => queue[0] as Request | undefined
export function confirmDialog(prompt: Prompt) {
  return new Promise<boolean|undefined>(resolve=>{
    const request:Request={...prompt,finish(value) {
      if(current()!==request) return
      queue.shift()
      resolve(value)
      publish()
    }}
    queue.push(request)
    publish()
  })
}
