import { Navigate } from "react-router";
import { useAuth } from "../context/AuthContext.jsx";

export default function OwnerRoute({ children }) {
  const { user } = useAuth();
  return user?.role === "owner" ? children : <Navigate to="/" replace />;
}
