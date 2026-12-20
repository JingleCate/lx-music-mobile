import { memo } from 'react'
import { Animated } from 'react-native'
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg'

// Deck coordinates are 360 × 338. The tangent at the bend meets the headshell at 45°.
const tube='M339 -23 L291 204 Q288 219 277 230 L251 256'

export default memo(function Tonearm({size,arm,dark}:{size:number,arm:Animated.Value,dark:boolean}) {
  const steel=dark?['#292b32','#666972','#c6cad2','#838790','#4e5058','#23252c','#9498a2','#44464f']:['#55585e','#b4b6ba','#fff','#c6c8cc','#87898c','#505258','#eceef0','#a8aaae']
  const edge=dark?'#c6c9d1':'#fff'
  const u=size/360
  // Pivot (328, 30) relative to the centre of the cropped SVG (284, 130).
  return <Animated.View pointerEvents="none" style={{
    position:'absolute',left:208*u,top:-34*u,width:152*u,height:328*u,
    transform:[{translateX:44*u},{translateY:-100*u},
      {rotate:arm.interpolate({inputRange:[0,1],outputRange:['-13deg','0deg']})},
      {translateY:100*u},{translateX:-44*u}],
  }}>
    <Svg width="100%" height="100%" viewBox="208 -34 152 328">
      <Defs>
        <LinearGradient id="chrome" x1="0%" y1="0%" x2="100%" y2="0%">
          {steel.map((stopColor,i)=>
            <Stop key={i} offset={['0','.09','.23','.46','.60','.73','.84','1'][i]} stopColor={stopColor}/>)}
        </LinearGradient>
        <LinearGradient id="ceramic" x1="20%" y1="0%" x2="80%" y2="100%">
          <Stop offset="0" stopColor={edge}/><Stop offset=".55" stopColor={dark?'#747881':'#f3f4f6'}/><Stop offset="1" stopColor={dark?'#373a42':'#c8c9cd'}/>
        </LinearGradient>
        <RadialGradient id="shade" cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor="#11131a" stopOpacity={0.52}/>
          <Stop offset="1" stopColor="#11131a" stopOpacity={0}/>
        </RadialGradient>
      </Defs>
      <Circle cx="332" cy="38" r="27" fill="url(#shade)"/>
      <Circle cx="254" cy="263" r="23" fill="url(#shade)"/>
      <G strokeLinecap="round" fill="none">
        {[15,10,7].map((w,i)=><Path key={w} d={tube} transform="translate(3 4)" stroke="#151825" strokeOpacity={0.045+i*0.032} strokeWidth={w}/>)}
        <Path d={tube} stroke={dark?'#262831':'#64666c'} strokeWidth="6.5"/>
        <Path d={tube} stroke={dark?'#595d67':'#a2a4aa'} strokeWidth="5" transform="translate(-0.3 -0.2)"/>
        <Path d={tube} stroke={dark?'#959ba5':'#edf0f4'} strokeWidth="3.1" transform="translate(-0.6 -0.3)"/>
        <Path d={tube} stroke={edge} strokeWidth="1.25" transform="translate(-1 -0.5)"/>
      </G>
      <G transform="rotate(12 328 30)">
        <Rect x="314" y="-15" width="28" height="21" rx="2" fill="url(#chrome)"/>
        <Rect x="314" y="-15" width="28" height="4" rx="1" fill="#15171c" fillOpacity={0.23}/>
        <Rect x="314" y="1" width="28" height="1.2" fill="#393b41" fillOpacity={0.5}/>
        <Rect x="314" y="3" width="28" height="1" fill="#fff" fillOpacity={0.55}/>
      </G>
      <G transform="rotate(45 251 256)">
        <Rect x="255" y="254" width="24" height="3" rx="1.5" fill="#a8a9ae"/>
        <Rect x="255" y="254" width="24" height="1.3" rx="0.6" fill={edge}/>
        <Rect x="243" y="241" width="16" height="30" rx="8" fill="url(#ceramic)" stroke={edge} strokeWidth="0.6"/>
        <Circle cx="251" cy="263" r="3" fill={dark?'#494b52':'#f2f3f4'} stroke="#c6c8cb" strokeWidth="0.8"/>
      </G>
      <Circle cx="330" cy="33" r="15.5" fill="#11131a" fillOpacity={0.16}/>
      <Circle cx="328" cy="30" r="15" fill="url(#ceramic)" stroke={edge} strokeWidth=".6"/>
      <Circle cx="328" cy="30" r="8" fill="url(#ceramic)" stroke={dark?'#494c54':'#caced2'} strokeWidth=".7"/>
    </Svg>
  </Animated.View>
})
