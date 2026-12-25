import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "@/app/auth-context";
import { queryClient } from "@/app/query-client";
import { AppRoutes } from "@/app/router";
import { ToastProvider } from "@/hooks/use-toast";
import { MotionProvider } from "@/lib/motion";

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ToastProvider>
          <MotionProvider>
            <AuthProvider>
              <AppRoutes />
            </AuthProvider>
          </MotionProvider>
        </ToastProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}