"use client"
import { useEffect, useState } from "react"
import { usePathname, useSearchParams, useRouter } from "next/navigation"
import Link from "next/link"
import { Download, AlertCircle } from "lucide-react"
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { SidebarTrigger, useSidebar } from "@/components/ui/sidebar"
import { Separator } from "@/components/ui/separator"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { listContext, titles, url, csvUrl } from "../lib/catalog.mjs"
import { Overview } from "./Overview"
import { Catalog } from "./Catalog"
import { Entry } from "./Entry"
import { Method } from "./Method"
import { Loading } from "./Loading"

function Topbar({ view, id, params }) {
  const { origin, filters } = listContext(view, params)
  const { isMobile } = useSidebar()
  return (
    <header className="flex h-16 shrink-0 items-center gap-3 border-b bg-card px-4 sm:px-7">
      <SidebarTrigger
        aria-label={isMobile ? "Открыть меню" : "Свернуть или развернуть меню"}
      />
      <Separator
        orientation="vertical"
        className="data-[orientation=vertical]:h-4"
      />
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem className="hidden sm:block">
            <BreadcrumbLink asChild>
              <Link href="/">Количественный анализ</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator className="hidden sm:block" />
          <BreadcrumbItem>
            {id ? (
              <BreadcrumbLink asChild>
                <Link href={url(origin, filters)}>
                  {titles[origin]}
                </Link>
              </BreadcrumbLink>
            ) : (
              <BreadcrumbPage>{titles[view]}</BreadcrumbPage>
            )}
          </BreadcrumbItem>
          {id && (
            <>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{decodeURIComponent(id)}</BreadcrumbPage>
              </BreadcrumbItem>
            </>
          )}
        </BreadcrumbList>
      </Breadcrumb>
      <span className="ml-auto hidden text-xs font-medium text-muted-foreground sm:block">
        2019 – 2026
      </span>
    </header>
  )
}

export default function Workspace() {
  const path = usePathname(),
    router = useRouter()
  const search = useSearchParams()
  const params = Object.fromEntries(search)
  const [, section, id] = path.split("/"),
    view = section || "overview"
  const [state, set] = useState({})
  const api = new URLSearchParams(search)
  api.delete("format")
  api.set("view", view)
  if (id) {
    api.set("id", decodeURIComponent(id))
  } else api.delete("id")
  const key = "/api/results?" + api
  useEffect(() => {
    const ctrl = new AbortController()
    fetch(key, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((data) => {
        if (!ctrl.signal.aborted) set({ key, path, data })
      })
      .catch(() => {
        if (!ctrl.signal.aborted)
          set({ key, data: { error: "Не удалось получить данные." } })
      })
    return () => ctrl.abort()
  }, [key, path])
  const ready = state.key === key
  const data =
    ready || (state.path === path && state.data?.rows) ? state.data : null
  function open(where, params) {
    router.push(url(where, params))
  }
  const update = (patch, replace = false) =>
    router[replace ? "replace" : "push"](
      url(view, { ...params, page: null, ...patch }),
      { scroll: false },
    )
  const overview = view === "overview"
  const period = params.period === "study" ? "study" : "all"
  const heading = !id && (
    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
      <h1 className={overview ? "mr-auto max-lg:basis-full" : "mr-auto"}>
        {overview ? "Обзор исследования" : titles[view]}
      </h1>
      {overview && (
        <TabsList aria-label="Период анализа">
          <TabsTrigger value="all" className="max-sm:text-xs">
            Весь период
          </TabsTrigger>
          <TabsTrigger value="study" className="max-sm:text-xs">
            Период диплома
          </TabsTrigger>
        </TabsList>
      )}
      {view !== "method" && (
        <Button asChild className="max-sm:ml-auto max-sm:px-2 max-sm:text-xs">
          <a href={csvUrl(view, params)} download>
            <Download />
            Скачать CSV
          </a>
        </Button>
      )}
    </div>
  )
  const contents = !data ? (
    <Loading />
  ) : data.error ? (
    <Alert variant="destructive">
      <AlertCircle />
      <AlertTitle>{data.error}</AlertTitle>
      <AlertDescription>
        <Link href={url(view)} className="record-link">
          В начало раздела
        </Link>
      </AlertDescription>
    </Alert>
  ) : id ? (
    <Entry {...{ view, data, params }} />
  ) : overview ? (
    <Overview {...{ data, open, params }} />
  ) : view === "method" ? (
    <Method data={data} open={open} />
  ) : (
    <Catalog key={view} loading={!ready} {...{ view, params, data, update }} />
  )
  return (
    <>
      <Topbar {...{ view, id, params }} />
      <section
        className="mx-auto flex w-full max-w-[1520px] min-w-0 flex-col gap-5 px-4 py-6 sm:px-7 lg:py-8 xl:px-10"
        aria-busy={!ready}
      >
        {overview ? (
          <Tabs
            value={period}
            onValueChange={(v) =>
              update({ period: v === "study" ? "study" : "" })
            }
            className="gap-3"
          >
            {heading}
            {["all", "study"].map((v) => (
              <TabsContent className="@container space-y-5" key={v} value={v}>
                {v === period && contents}
              </TabsContent>
            ))}
          </Tabs>
        ) : (
          <>
            {heading}
            {contents}
          </>
        )}
      </section>
    </>
  )
}
