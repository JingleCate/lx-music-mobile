import Svg, { Defs, RadialGradient, Stop, Path, G } from 'react-native-svg'

export default function Brand() {
  return <Svg width={64} height={64} viewBox="0 0 108 108">
    <Defs>
      <RadialGradient id="orange" cx="38%" cy="24%" rx="84%" ry="84%">
        <Stop offset="0" stopColor="#ffdb08"/><Stop offset=".48" stopColor="#ff9200"/><Stop offset="1" stopColor="#ed4000"/>
      </RadialGradient>
    </Defs>
    <Path fill="#071437" d="M17 54a37 37 0 1 1 74 0H85a31 31 0 1 0-62 0Z"/>
    <Path fill="#428cff" d="M18 54a36 36 0 0 1 72 0a35 35 0 0 0-72 0Z"/>
    <Path fill="url(#orange)" d="M23 66a31 29 0 1 0 62 0a31 29 0 1 0-62 0"/>
    <Path fill="#fff5ba" d="M32 53C31 48 39 40 45 41Q49 42 44 45Q38 47 34 53Q32 55 32 53Z"/>
    <Path fill="#398403" d="M50 39C50 36 48 34 49 33Q52 31 53 35C56 24 65 24 73 25Q69 36 58 37Q54 37 54 39Q52 41 50 39Z"/>
    <Path fill="#91d800" d="M53 37Q57 22 73 25Q68 29 62 30Q55 32 53 37Z"/>
    <Path d="M37 59Q41 64 46 59M62 59Q66 64 71 59M49 65Q54 71 59 65" fill="none" stroke="#071437" strokeWidth="2.6" strokeLinecap="round"/>
    {['translate(0 0)','translate(108 0) scale(-1 1)'].map(transform=><G key={transform} transform={transform}>
      <Path fill="#061337" d="M29 54C31 45 12 47 11 62C10 73 15 79 23 80Q29 81 28 74Q26 67 29 54Z"/>
      <Path fill="#338fff" d="M13 67Q11 56 22 51Q14 56 13 67Z"/>
    </G>)}
  </Svg>
}
