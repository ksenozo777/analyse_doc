import "./style.css"
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar"
import { Navigation } from "./components/Navigation"

export const metadata = { title: "Документы и инициативы · 2019–2026" }

export default function Layout({ children }) {
  return (
    <html lang="ru">
      <body>
        <SidebarProvider style={{ "--sidebar-width": "15rem" }}>
          <Navigation />
          <SidebarInset className="min-w-0">{children}</SidebarInset>
        </SidebarProvider>
      </body>
    </html>
  )
}
