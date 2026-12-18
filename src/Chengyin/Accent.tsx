import { requireNativeComponent, type ViewProps } from 'react-native'

export default requireNativeComponent<ViewProps & { ink:string, fraction?:number }>('ChengyinAccent')
