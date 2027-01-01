import { ThemePreset } from '../types/theme';
import { makeToken } from '../utils/color';

interface MechanicalSpec {
  id: string;
  name: string;
  subtitle: string;
  light: boolean;
  /** Letras, números y símbolos. */
  letters: string;
  /** Shift, borrar, ?123, coma y punto, y la tecla larga de la barra. */
  mods: string;
  enter: string;
  enterIcon: string;
  space: string;
  /** Huecos entre teclas. */
  gaps: string;
  /**
   * Orillas, navegación y fondo de los menús; por defecto, como los huecos. En un tema
   * claro con huecos oscuros va claro, o los rótulos del menú no se leerían.
   */
  frame?: string;
  /** Teclas de la barra con los botones redondos; por defecto, como las de función. */
  barButtons?: string;
  /** Iconos de los botones redondos y realces de los paneles. */
  accent: string;
  text: string;
  textSec: string;
  panel: string;
  popup: string;
  /** Una luz, o filo, letras, Shift, Enter y el arco del espacio y la barra. */
  lights: string[];
}

function mechanical(spec: MechanicalSpec): ThemePreset {
  const frame = spec.frame ?? spec.gaps;
  const solid = (hex: string) => makeToken(hex, 100);
  return {
    id: spec.id,
    name: spec.name,
    category: 'Mecánicos',
    subtitle: spec.subtitle,
    config: {
      name: spec.name,
      is_light_theme: spec.light,
      prefer_key_border: true,
      lock_key_border: true,
      keyShape: 'expressive',
      borderWidth: '0dp',
      colors: {
        color_base_bg: solid(frame),
        color_bar_bg: solid(spec.mods),
        color_key_bg: solid(spec.letters),
        color_key_pressed: solid(spec.letters),
        color_key_action: solid(spec.mods),
        color_accent: solid(spec.enter),
        color_popup_bg: solid(spec.popup),
        color_panel_bg: solid(spec.panel),
        color_text: solid(spec.text),
        color_text_sec: solid(spec.textSec),
        color_border: solid(spec.letters),
      },
      texture: {
        enabled: true,
        topColor: frame,
        topAlpha: 100,
        bottomColor: frame,
        bottomAlpha: 100,
        noiseIntensity: 0,
        sheenIntensity: 0,
        pattern: {
          id: 'mecanico',
          colors: [
            spec.space,
            spec.gaps,
            spec.barButtons ?? spec.mods,
            spec.accent,
            spec.enterIcon,
            ...spec.lights,
          ],
        },
      },
    },
  };
}

/** 10 teclados mecánicos: la misma tecla en todos (ver mechKey.ts) y otros colores. */
export const MECHANICAL_PRESETS: ThemePreset[] = [
  mechanical({
    id: 'taxi-nocturno',
    name: 'Taxi nocturno',
    subtitle: 'Gris y amarillo con luz ámbar',
    light: false,
    letters: '#595C64',
    mods: '#26272C',
    enter: '#FFCF1C',
    enterIcon: '#17181B',
    space: '#FFCF1C',
    gaps: '#0D0E11',
    accent: '#FFCF1C',
    text: '#FFD637',
    textSec: '#D8C98C',
    panel: '#16171A',
    popup: '#2C2E33',
    lights: ['#FF9A00'],
  }),
  mechanical({
    id: 'domino-lima',
    name: 'Dominó lima',
    subtitle: 'Blanco y negro con luz lima',
    light: false,
    letters: '#F4F5F2',
    mods: '#1E1F22',
    enter: '#C8F52A',
    enterIcon: '#17181B',
    space: '#C8F52A',
    gaps: '#0B0C0D',
    accent: '#568D00',
    text: '#568D00',
    textSec: '#B9C2A8',
    panel: '#0F1011',
    popup: '#191B1D',
    lights: ['#B6FF1A'],
  }),
  mechanical({
    id: 'brasa',
    name: 'Brasa',
    subtitle: 'Grafito y naranja con luz de brasa',
    light: false,
    letters: '#3E434C',
    mods: '#2A2D33',
    enter: '#FF7A1A',
    enterIcon: '#17181B',
    space: '#3E434C',
    gaps: '#0E0F12',
    barButtons: '#FF7A1A',
    accent: '#FF8A35',
    text: '#FDFDFD',
    textSec: '#C9B3A4',
    panel: '#17191D',
    popup: '#2A2D33',
    lights: ['#FF5A1F'],
  }),
  mechanical({
    id: 'arcade',
    name: 'Arcade',
    subtitle: 'Negro con luz de varios colores',
    light: false,
    letters: '#1D1E22',
    mods: '#141518',
    enter: '#1D1E22',
    enterIcon: '#FDFDFD',
    space: '#1D1E22',
    gaps: '#050506',
    accent: '#B98CFF',
    text: '#FDFDFD',
    textSec: '#B5B0C6',
    panel: '#0C0C0F',
    popup: '#1D1E22',
    lights: ['#8A3DFF', '#1E9BFF', '#FF2E8A', '#2EE66E', '#1E8BFF', '#5B3DFF', '#B93DFF', '#FF2E7A', '#FF8A1E', '#E8E03A', '#2EE66E'],
  }),
  mechanical({
    id: 'cemento-y-lima',
    name: 'Cemento y lima',
    subtitle: 'Gris claro y lima sobre huecos negros',
    light: true,
    letters: '#A3A7AE',
    mods: '#F3F4F5',
    enter: '#CDF53A',
    enterIcon: '#17181B',
    space: '#CDF53A',
    gaps: '#15161A',
    frame: '#CDD0D5',
    accent: '#3F4D00',
    text: '#17181B',
    textSec: '#4A4E55',
    panel: '#E6E8EA',
    popup: '#F8F9FA',
    lights: ['#D4FF4A'],
  }),
  mechanical({
    id: 'mandarina-y-crema',
    name: 'Mandarina y crema',
    subtitle: 'Naranja y crema con luz de varios colores',
    light: true,
    letters: '#F0975A',
    mods: '#FFF0C9',
    enter: '#FFF0C9',
    enterIcon: '#C4390B',
    space: '#F0975A',
    gaps: '#F4E6CC',
    accent: '#8A2203',
    text: '#3A1606',
    textSec: '#7A4A2C',
    panel: '#FFF0D6',
    popup: '#FFF8E8',
    lights: ['#FF3F8A', '#6A4BFF', '#FF4B2E', '#2ECC5A', '#FF3B2E', '#FF4AA0', '#5A4BFF', '#1EBEFF', '#4CE04C'],
  }),
  mechanical({
    id: 'invernadero',
    name: 'Invernadero',
    subtitle: 'Blanco, salvia y vino con luz rosa y celeste',
    light: true,
    letters: '#FBFBF6',
    mods: '#ABCDA0',
    enter: '#7E2240',
    enterIcon: '#FDFDFD',
    space: '#7E2240',
    gaps: '#7FA673',
    accent: '#7E2240',
    text: '#26331F',
    textSec: '#4C5E44',
    panel: '#E6F0E0',
    popup: '#FBFBF6',
    lights: ['#FF4AC0', '#2EBEFF', '#FFC83A', '#6A5BFF', '#FF5A3A', '#FF4AC0', '#6A5BFF', '#2EBEFF', '#FFE03A', '#A6F02A'],
  }),
  mechanical({
    id: 'arrecife',
    name: 'Arrecife',
    subtitle: 'Turquesa y coral sobre azul marino',
    light: true,
    letters: '#86E3D3',
    mods: '#FF958B',
    enter: '#FF958B',
    enterIcon: '#0E1B46',
    space: '#FF958B',
    gaps: '#0C1538',
    frame: '#C9F0E9',
    accent: '#A51C2B',
    text: '#0E1B46',
    textSec: '#35507A',
    panel: '#E2F7F3',
    popup: '#F6FDFB',
    lights: ['#2EE6FF'],
  }),
  mechanical({
    id: 'pulso-violeta',
    name: 'Pulso violeta',
    subtitle: 'Violeta y menta sobre azul noche',
    light: false,
    letters: '#232A45',
    mods: '#7239FC',
    enter: '#75EBCB',
    enterIcon: '#0B0E19',
    space: '#232A45',
    gaps: '#05060B',
    accent: '#75EBCB',
    text: '#FDFDFD',
    textSec: '#B9B3DC',
    panel: '#0B0E19',
    popup: '#1A2036',
    lights: ['#8A55FF', '#75EBCB', '#B79BFF', '#75EBCB', '#7239FC', '#75EBCB', '#7239FC'],
  }),
  mechanical({
    id: 'marea-alta',
    name: 'Marea alta',
    subtitle: 'Azul marino y naranja con luz celeste',
    light: false,
    letters: '#2456C8',
    mods: '#10255F',
    enter: '#FF9A3D',
    enterIcon: '#1D1206',
    space: '#2456C8',
    gaps: '#060F2A',
    accent: '#FFB067',
    text: '#FDFDFD',
    textSec: '#B4C8F2',
    panel: '#0A1738',
    popup: '#16306F',
    lights: ['#1EA8FF'],
  }),
];
