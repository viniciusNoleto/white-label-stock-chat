import { useMutation } from '@tanstack/react-query';
import { logoutUserService } from '../services/logoutUser';

export function useLogoutLogicData({ onSuccess }: { onSuccess: () => void }) {
  const logoutMutation = useMutation({
    mutationFn: () => logoutUserService(),
    onSettled: () => {
      onSuccess();
    },
  });

  return {
    logoutMutation,
  };
}
