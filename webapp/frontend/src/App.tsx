import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import AnalysisPage from "./pages/AnalysisPage";
import LoginPage from "./pages/LoginPage";
import ReviewPage from "./pages/ReviewPage";
import StructurePage from "./pages/StructurePage";
import TaskListPage from "./pages/TaskListPage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LoginPage />} />
        <Route path="/tasks" element={<TaskListPage />} />
        <Route path="/review/:campaignId" element={<ReviewPage />} />
        <Route path="/analysis/:sessionId" element={<AnalysisPage />} />
        <Route path="/structure/:sessionId" element={<StructurePage />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </BrowserRouter>
  );
}
