"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  LayoutDashboard,
  Files,
  Flag,
  Globe2,
  BookOpen,
  ArrowUpRight,
  Table2,
  FileText,
  X,
} from "lucide-react"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarHeader,
  SidebarSeparator,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar"
import { Button } from "@/components/ui/button"
import { titles, url } from "../lib/catalog.mjs"

const icons = {
  overview: LayoutDashboard,
  documents: Files,
  initiatives: Flag,
  participation: Globe2,
  method: BookOpen,
}
const resources = [
  [
    "Таблица данных",
    Table2,
    "https://docs.google.com/spreadsheets/d/1Q-2Y7cAcZGMhPJ-bjZrMfCgUFYLt5dN16bKJ8_V7-n0/edit?usp=sharing",
  ],
  [
    "План исследования",
    FileText,
    "https://docs.google.com/document/d/1etPR0QyxbtwyhUVVhBOwIlqZrgUUZ2Am/edit?usp=sharing",
  ],
]

export function Navigation() {
  const active = usePathname().split("/")[1] || "overview"
  const { setOpenMobile } = useSidebar()
  const close = () => setOpenMobile(false)
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-16 justify-center">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            onClick={close}
            className="flex items-center gap-2 pl-2 font-semibold text-lg tracking-tight text-foreground group-data-[collapsible=icon]:pl-0"
            aria-label="Япония и ЮВА"
          >
            <svg
              viewBox="0 0 42 38"
              className="size-8 shrink-0"
              aria-hidden="true"
            >
              <circle cx="21" cy="18" r="15" fill="var(--chart-2)" />
              <path
                d="M1 22H41M4 28H38M9 34H33"
                stroke="var(--primary)"
                strokeWidth="5"
              />
              <path
                d="M1 19H41M2 25H40M5 31H37"
                stroke="var(--sidebar)"
                strokeWidth="2"
              />
            </svg>
            <span className="whitespace-nowrap group-data-[collapsible=icon]:hidden">
              Япония и ЮВА
            </span>
          </Link>
          <Button
            className="md:hidden"
            variant="ghost"
            size="icon-sm"
            onClick={close}
            aria-label="Закрыть меню"
          >
            <X />
          </Button>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label="Разделы">
          {[
            [
              "Исследование",
              ["overview", "documents", "initiatives", "participation"],
            ],
            ["Справка", ["method"]],
          ].map(([label, keys]) => (
            <SidebarGroup key={label}>
              <SidebarGroupLabel>{label}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {keys.map((key) => {
                    const Icon = icons[key]
                    return (
                      <SidebarMenuItem key={key}>
                        <SidebarMenuButton
                          asChild
                          tooltip={titles[key]}
                          isActive={key === active}
                          className="h-10 gap-3 px-3"
                        >
                          <Link
                            aria-current={key === active ? "page" : undefined}
                            href={url(key)}
                            onClick={close}
                          >
                            <Icon />
                            <span>{titles[key]}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    )
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </nav>
      </SidebarContent>
      <SidebarSeparator className="mx-0" />
      <SidebarFooter className="pb-4">
        <SidebarGroupLabel>Материалы</SidebarGroupLabel>
        <SidebarMenu>
          {resources.map(([label, Icon, href]) => (
            <SidebarMenuItem key={href}>
              <SidebarMenuButton asChild tooltip={label}>
                <a href={href} target="_blank" rel="noreferrer">
                  <Icon />
                  <span>{label}</span>
                  <ArrowUpRight className="ml-auto text-muted-foreground" />
                </a>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
