import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./Layout";
import { Censo } from "./routes/Censo";
import { Guadalajara } from "./routes/Guadalajara";
import { Historia } from "./routes/Historia";

export function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Navigate to="/guadalajara" replace />} />
          <Route path="/guadalajara" element={<Guadalajara />} />
          <Route path="/censo" element={<Censo />} />
          <Route path="/historia" element={<Historia />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
