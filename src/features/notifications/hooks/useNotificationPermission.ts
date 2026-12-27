import { useEffect } from "react";
import { AppState } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import {
  getNotificationPermissionState,
  requestNotificationPermission,
} from "../notificationPermissions";

export const useNotificationPermission = () => {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: queryKeys.notificationPermission,
    queryFn: getNotificationPermissionState,
  });

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        queryClient.invalidateQueries({ queryKey: queryKeys.notificationPermission });
      }
    });
    return () => subscription.remove();
  }, [queryClient]);

  const requestPermission = useMutation({
    mutationFn: requestNotificationPermission,
    onSuccess: (state) => {
      queryClient.setQueryData(queryKeys.notificationPermission, state);
    },
  });

  return { ...query, requestPermission };
};
