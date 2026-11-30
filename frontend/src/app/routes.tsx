import { Navigate, Route, Routes } from "react-router-dom";
import { RoleGate } from "../auth/RoleGate";
import { useAuth } from "../auth/AuthProvider";
import { homePath } from "../auth/types";
import { Shell } from "../layout/Shell";
import { PlaceholderPage } from "../pages/PlaceholderPage";

function HomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={user ? homePath(user.role) : "/"} replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route element={<RoleGate allow={["student"]} />}>
          <Route
            path="/"
            element={
              <PlaceholderPage
                title="На хранении"
                text="Список найденных вещей: поиск, категория и карточка, в которой студент отвечает на проверочные вопросы."
              />
            }
          />
          <Route
            path="/lost"
            element={
              <PlaceholderPage
                title="Мои потери"
                text="Отчёт о потере и совпадения с тем, что уже лежит на стойке."
              />
            }
          />
          <Route
            path="/claims"
            element={
              <PlaceholderPage
                title="Мои заявки"
                text="Статус каждой заявки. Стойка, куда прийти, появляется только после одобрения."
              />
            }
          />
        </Route>

        <Route element={<RoleGate allow={["desk_admin"]} />}>
          <Route
            path="/desk/claims"
            element={
              <PlaceholderPage
                title="Заявки"
                text="Очередь на разбор: вопрос, правильный ответ и ответ студента рядом."
              />
            }
          />
          <Route
            path="/desk/intake"
            element={
              <PlaceholderPage
                title="Принять вещь"
                text="Карточка находки, место хранения, секретные вопросы и фото."
              />
            }
          />
          <Route
            path="/desk/handover"
            element={
              <PlaceholderPage
                title="Выдача"
                text="Запись передачи вещи по уже одобренной заявке."
              />
            }
          />
        </Route>

        <Route element={<RoleGate allow={["sys_admin"]} />}>
          <Route
            path="/admin"
            element={
              <PlaceholderPage
                title="Квартал"
                text="Сколько вещей найдено, возвращено и помечено к утилизации за квартал."
              />
            }
          />
          <Route
            path="/admin/users"
            element={
              <PlaceholderPage
                title="Роли"
                text="Пользователи кампуса и смена роли. Свою роль администратор не меняет."
              />
            }
          />
          <Route
            path="/admin/retention"
            element={
              <PlaceholderPage
                title="Срок хранения"
                text="Через сколько дней вещь помечается к утилизации."
              />
            }
          />
          <Route
            path="/admin/audit"
            element={
              <PlaceholderPage title="Журнал" text="Кто менял роли, срок хранения и заявки." />
            }
          />
        </Route>

        <Route path="*" element={<HomeRedirect />} />
      </Route>
    </Routes>
  );
}
