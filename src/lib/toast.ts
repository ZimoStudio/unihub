import { Alert } from "react-native";
import Toast from "react-native-toast-message";

export const toast = {
  error: (message: string) => {
    const stack = new Error("toast.error called").stack ?? "Stack unavailable";

    Alert.alert("Toast Diagnostic", `${message}\n\nCall Stack:\n${stack}`);

    Toast.show({
      type: "error",
      text1: message,
      position: "top",
      visibilityTime: 3500,
    });
  },

  success: (message: string) =>
    Toast.show({
      type: "success",
      text1: message,
      position: "top",
      visibilityTime: 2500,
    }),

  info: (message: string) =>
    Toast.show({
      type: "info",
      text1: message,
      position: "top",
      visibilityTime: 3000,
    }),
};
