import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import "./index.css";
import DeliveryPortal from "./portals/delivery/DeliveryPortal";
import AdminPortal from "./portals/admin/AdminPortal";
import QueuePortal from "./portals/queue/QueuePortal";
import Landing from "./portals/Landing";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/delivery" element={<DeliveryPortal />} />
        <Route path="/admin/*" element={<AdminPortal />} />
        <Route path="/queue" element={<QueuePortal />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
