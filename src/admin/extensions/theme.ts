// 将灵感图谱石墨银的深浅色映射到 Strapi Design System，保留发布状态和错误各自的语义色。
export const theme = {
  light: {
    borderRadius: '10px',
    colors: {
      neutral0: '#f5f5f6', neutral100: '#d7d9de', neutral150: '#d0d3d9',
      neutral200: '#848891', neutral300: '#6e727c', neutral400: '#60656e',
      neutral500: '#555a63', neutral600: '#484c54', neutral700: '#34373d',
      neutral800: '#101216', neutral900: '#101216', neutral1000: '#101216',
      primary100: '#dfe1e5', primary200: '#a5aab4', primary500: '#4c5059',
      primary600: '#34373d', primary700: '#101216',
      buttonPrimary500: '#34373d', buttonPrimary600: '#101216', buttonNeutral0: '#f5f5f6',
    },
    shadows: {
      focus: 'inset 0 0 0 2px #484c54',
      focusShadow: '0 0 0 2px #484c54',
      tableShadow: '0 1px 2px rgba(32,34,38,.05), 0 12px 30px -18px rgba(32,34,38,.28)',
      popupShadow: '0 18px 44px -18px rgba(32,34,38,.3), 0 1px 3px rgba(32,34,38,.06)',
    },
  },
  dark: {
    borderRadius: '10px',
    colors: {
      neutral0: '#34373d', neutral100: '#101216', neutral150: '#494d54',
      neutral200: '#8c919c', neutral300: '#a5aab4', neutral400: '#b3b7c1',
      neutral500: '#c6c9d1', neutral600: '#d1d4dc', neutral700: '#e0e2e8',
      neutral800: '#f0f2f7', neutral900: '#f0f2f7', neutral1000: '#ffffff',
      primary100: '#494d54', primary200: '#9398a2', primary500: '#cdd0d7',
      primary600: '#f0f2f7', primary700: '#ffffff',
      buttonPrimary500: '#cdd0d7', buttonPrimary600: '#f0f2f7', buttonNeutral0: '#101216',
    },
    shadows: {
      focus: 'inset 0 0 0 2px #cdd0d7',
      focusShadow: '0 0 0 2px #cdd0d7',
      tableShadow: 'inset 0 1px 0 rgba(255,255,255,.09), 0 12px 32px -18px rgba(0,0,0,.8)',
      popupShadow: '0 24px 56px -20px rgba(0,0,0,.8), inset 0 1px 0 rgba(255,255,255,.11)',
    },
  },
};
