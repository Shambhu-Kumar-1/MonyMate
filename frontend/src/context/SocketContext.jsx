import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import { useAuth } from './AuthContext';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [liveToast, setLiveToast] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem('monymate_token');
    if (!user || !token) return;

    const socket = io({
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    socket.on('notification', (notif) => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      setLiveToast(notif.message);
      setTimeout(() => setLiveToast(null), 4500);
    });

    socket.on('balance:updated', () => {
      queryClient.invalidateQueries({ queryKey: ['balances'] });
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['wallet'] });
    });

    return () => {
      socket.disconnect();
    };
  }, [user, queryClient]);

  return (
    <SocketContext.Provider value={{}}>
      {children}
      {liveToast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-2xl border border-emerald-500/40 flex items-start gap-3">
          <Bell className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <p className="text-xs leading-relaxed">{liveToast}</p>
        </div>
      )}
    </SocketContext.Provider>
  );
}

export const useSocket = () => useContext(SocketContext);
