import { createContext, useContext, useState, useEffect } from "react";
import socket from "../socket.js";

const AuthProvider = createContext();

export function AuthContext({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkSession = async () => {
      try {
        const response = await fetch(
          `${import.meta.env.VITE_API_URL}/authentication/me`,
          {
            credentials: "include",
          },
        );

        if (response.ok) {
          const data = await response.json();
          setUser(data.data);
        } else {
          setUser(null);
        }
      } catch (error) {
        console.error("Session verification failed:", error);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    checkSession();
  }, []);

  useEffect(() => {
    if (user) {
      socket.connect();
    } else {
      socket.disconnect();
    }

    return () => {
      socket.disconnect();
    };
  }, [user]);

  return (
    <>
      <AuthProvider.Provider value={{ user, setUser, loading }}>
        {children}
      </AuthProvider.Provider>
    </>
  );
}

export function useAuth() {
  return useContext(AuthProvider);
}
