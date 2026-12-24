import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { darkTheme } from "@/src/shared/theme/semantic";
import { screenErrorLayout } from "@/src/components/ErrorBoundary";
import Landing from "../../screens/Authentication/Landing";
import Register from "../../screens/Authentication/Register";
import Login from "../../screens/Authentication/Login";
import ResetPassword from "../../screens/Authentication/ResetPassword";

export type AuthStackParamList = {
  Landing: undefined;
  Register: undefined;
  Login: undefined;
  ResetPassword: { email?: string } | undefined;
};

const Stack = createNativeStackNavigator<AuthStackParamList>();

interface AuthStackProps {
  initialRouteName?: keyof AuthStackParamList;
}

function AuthStack({ initialRouteName = "Landing" }: AuthStackProps) {
  return (
    // Each auth screen now owns its safe area and keyboard avoidance via ScreenScaffold.
      <Stack.Navigator screenLayout={screenErrorLayout} initialRouteName={initialRouteName} screenOptions={{ contentStyle: { backgroundColor: darkTheme.colors.surfaceBase } }}>
        <Stack.Screen
          name="Landing"
          component={Landing}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Register"
          component={Register}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Login"
          component={Login}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="ResetPassword"
          component={ResetPassword}
          options={{ headerShown: false }}
        />
      </Stack.Navigator>
  );
}

export default AuthStack;
