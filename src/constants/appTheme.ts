export const theme = {
  colors: {
    primary: "#006BE6",
    primaryDark: "#0050B3",
    primarySoft: "#EAF2FC",

    accent: "#F2D43D",
    accentSoft: "#FFF9D9",

    background: "#F7F9FC",
    surface: "#FFFFFF",
    placeholder: "#EDF1F6",

    text: "#1E2125",
    textMuted: "#667085",
    border: "#E5E9F0",

    danger: "#B42318",
    dangerSoft: "#FDE8E6",
    success: "#1F7A4D",
    successSoft: "#E3F4EA",
    disabled: "#8A94A3",
    white: "#FFFFFF",
    overlay: "rgba(17, 24, 39, 0.55)",
  },
  spacing: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 },
  radius: { sm: 8, md: 12, lg: 16, full: 999 },
  font: { xs: 12, sm: 14, md: 16, lg: 18, xl: 22, xxl: 28 },
  fonts: {
    display: "BricolageGrotesque_800ExtraBold",
    heading: "BricolageGrotesque_700Bold",
    body: "InstrumentSans_400Regular",
    bodyBold: "InstrumentSans_600SemiBold",
  },
  border: { width: 1 },
  shadow: {
    card: {
      shadowColor: "#101828",
      shadowOpacity: 0.06,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 2 },
      elevation: 2,
    },
    raised: {
      shadowColor: "#101828",
      shadowOpacity: 0.12,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 6 },
      elevation: 6,
    },
  },
} as const;
