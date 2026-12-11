import { useContext } from "react";
import { SocketContext } from "../context/contexts";

export const useSocket = () => useContext(SocketContext);
