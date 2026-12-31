import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Search,
  RotateCcw,
  SlidersHorizontal,
  SearchX,
} from "lucide-react"
import { Card, CardContent, CardFooter } from "@/components/ui/card"
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectItem,
  SelectContent,
} from "@/components/ui/select"
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from "@/components/ui/collapsible"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
} from "@/components/ui/pagination"
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyMedia,
} from "@/components/ui/empty"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { columns, statuses, url } from "../lib/catalog.mjs"

const labels = {
  location: "Упомянутые страны",
  group: "Группа",
  year: "Год",
  scope: "Формат",
  country: "Страна",
  status: "Статус",
  sheet: "Лист",
  kind: "Вид документа",
  publisher: "Издатель",
  field: "Тематика",
  access: "Доступ",
  period: "Период",
  initiative: "Инициатива",
}
const additional = [
  "sheet",
  "access",
  "status",
  "kind",
  "initiative",
  "location",
  "group",
]

function SearchBox({ q, update }) {
  const [value, setValue] = useState(q)
  const timer = useRef()
  const latest = useRef(update)
  useEffect(() => {
    latest.current = update
  }, [update])
  useEffect(() => {
    setValue(q)
    return () => clearTimeout(timer.current)
  }, [q])
  function search(text) {
    clearTimeout(timer.current)
    setValue(text)
    timer.current = setTimeout(() => latest.current({ q: text }, true), 350)
  }
  return (
    <form
      className="relative min-w-0 flex-[1_1_210px] max-sm:basis-full"
      onSubmit={(e) => {
        e.preventDefault()
        clearTimeout(timer.current)
        update({ q: value })
      }}
    >
      <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" />
      <Input
        type="search"
        className="pl-9"
        aria-label="Поиск"
        placeholder="Поиск по коду или тексту"
        value={value}
        onChange={(e) => search(e.target.value)}
      />
    </form>
  )
}

function Choice({ name, choices, value, update }) {
  const limit = name === "size"
  const label = limit ? "На странице" : labels[name]
  const options = Array.isArray(choices)
    ? choices.map((x) => [x, x])
    : Object.entries(choices)
  return (
    <Select
      value={String(value || "__all")}
      onValueChange={(v) => update({ [name]: v === "__all" ? "" : v })}
    >
      <SelectTrigger
        aria-label={label}
        title={label}
        size={limit ? "sm" : "default"}
        className={cn(
          "bg-card [&_[data-slot=select-value]]:block [&_[data-slot=select-value]]:truncate",
          limit
            ? "w-20"
            : "min-w-0 max-w-48 max-sm:flex-[1_1_44%] max-sm:max-w-full",
          !limit && value && "border-ring/60 bg-accent text-accent-foreground",
        )}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent
        position="popper"
        align="start"
        className="max-h-80 max-w-[min(88vw,24rem)]"
      >
        {!limit && (
          <SelectItem value="__all">
            {name === "period" ? "Весь период" : label}
          </SelectItem>
        )}
        {options.map(([key, title]) => (
          <SelectItem key={key} value={String(key)}>
            {title}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function Filters({ view, filters, params, update }) {
  const advanced =
    view === "documents" ? additional.filter((k) => filters[k]) : []
  const active = advanced.filter((k) => params[k]).length
  const [expanded, expand] = useState(!!active)
  useEffect(() => {
    if (active) expand(true)
  }, [active])
  const choice = (k) => (
    <Choice
      key={k}
      name={k}
      choices={filters[k]}
      value={params[k]}
      update={update}
    />
  )
  return (
    <Card className="py-4">
      <CardContent className="px-4">
        <Collapsible open={expanded} onOpenChange={expand}>
          <div className="flex flex-wrap gap-2">
            <SearchBox q={params.q || ""} update={update} />
            {Object.keys(filters)
              .filter((k) => !advanced.includes(k))
              .map(choice)}
            {!!advanced.length && (
              <CollapsibleTrigger asChild>
                <Button
                  variant="outline"
                  className="data-[state=open]:bg-accent"
                >
                  <SlidersHorizontal />
                  Ещё{active > 0 && <Badge variant="secondary">{active}</Badge>}
                </Button>
              </CollapsibleTrigger>
            )}
            <Button variant="ghost" asChild>
              <Link href={url(view)}>
                <RotateCcw />
                Сбросить
              </Link>
            </Button>
          </div>
          <CollapsibleContent>
            <div className="mt-3 flex flex-wrap gap-2 border-t pt-3">
              {advanced.map(choice)}
            </div>
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  )
}

function cell(view, r, k, params) {
  const target = view === "documents" ? "documents" : "initiatives"
  const origin =
    view === "participation" ? { ...params, from: "participation" } : params
  const href = url(target, origin, r.id)
  switch (k) {
    case "id":
      return (
        <Link className="record-link record-code" href={href}>
          {r.id}
        </Link>
      )
    case "name":
    case "title":
      return (
        <Link className="record-link" href={href}>
          {r[k]}
        </Link>
      )
    case "source":
      return r.source ? (
        <Link
          className="record-link record-code"
          href={url("documents", origin, r.source)}
        >
          {r.source}
        </Link>
      ) : (
        "—"
      )
    case "status":
      return (
        <Badge variant={r.status === "count" ? "secondary" : "outline"}>
          {statuses[r.status]}
        </Badge>
      )
    case "links":
      return (
        <Button size="xs" variant="secondary" asChild>
          <Link
            href={
              view === "initiatives"
                ? url("documents", { initiative: r.id })
                : href
            }
          >
            {r.links}
          </Link>
        </Button>
      )
    case "role":
      return r.source ? (
        r.role
      ) : (
        <Badge variant="outline">Требует проверки</Badge>
      )
    case "year":
      return r.year || (r.status === "earlier" ? "До 2019" : "—")
    default:
      return r[k] || "—"
  }
}

function Pages({ view, params, page, pages, update }) {
  const low = Math.max(1, Math.min(page - 1, pages - 2))
  const buttons = Array.from({ length: Math.min(3, pages) }, (_, i) => i + low)
  return (
    <Pagination className="mx-0 w-auto" aria-label="Страницы таблицы">
      <PaginationContent>
        <PaginationItem>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Предыдущая страница"
            disabled={page <= 1}
            onClick={() => update({ page: page - 1 })}
          >
            <ChevronLeft />
          </Button>
        </PaginationItem>
        {buttons.map((n) => (
          <PaginationItem key={n}>
            <PaginationLink
              size="icon-sm"
              isActive={n === page}
              aria-label={"Страница " + n}
              href={url(view, { ...params, page: n })}
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault()
                  update({ page: n })
                }
              }}
            >
              {n}
            </PaginationLink>
          </PaginationItem>
        ))}
        <PaginationItem>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Следующая страница"
            disabled={page >= pages}
            onClick={() => update({ page: page + 1 })}
          >
            <ChevronRight />
          </Button>
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  )
}

export function Catalog({ view, data, params, update, loading }) {
  const { rows, filters, sort, dir, page, size, pages, total } = data
  const cols = Object.entries(columns[view])
  const start = (page - 1) * size
  return (
    <>
      {view === "participation" && (
        <p className="text-muted-foreground">
          Многосторонние инициативы за период диплома. Дата сведений указывает,
          когда участие подтверждено источником. Оно могло начаться раньше.
        </p>
      )}
      <Filters {...{ view, filters, params, update }} />
      <Card className="min-w-0 gap-0 overflow-hidden py-0">
        <div className="flex items-center justify-between gap-2 px-3 py-3 text-xs text-muted-foreground sm:px-5 sm:text-sm">
          <span aria-live="polite">
            {loading ? "Загрузка…" : "Найдено записей"}{" "}
            <Badge variant="secondary">{total}</Badge>
          </span>
          <div className="flex items-center gap-2">
            <span className="max-sm:sr-only">На странице</span>
            <Choice
              name="size"
              choices={[10, 20, 50, 100]}
              value={size}
              update={update}
            />
          </div>
        </div>
        <Table className="border-t text-[13px] [&_td]:px-2 [&_td]:py-3 [&_td]:align-top sm:[&_td]:px-4 max-sm:[&_th]:px-0">
          <TableHeader className="bg-muted/60">
            <TableRow>
              {cols.map(([k, label]) => {
                const Arrow =
                  k !== sort ? ArrowUpDown : dir === "asc" ? ArrowUp : ArrowDown
                return (
                  <TableHead
                    key={k}
                    aria-sort={
                      k === sort
                        ? dir === "asc"
                          ? "ascending"
                          : "descending"
                        : "none"
                    }
                  >
                    <Button
                      size="sm"
                      variant="ghost"
                      className={cn(
                        "text-xs text-muted-foreground",
                        k === sort && "text-primary",
                      )}
                      onClick={() =>
                        update({
                          sort: k,
                          dir: k === sort && dir === "asc" ? "desc" : "asc",
                        })
                      }
                    >
                      {label}
                      <Arrow className="size-3.5" />
                    </Button>
                  </TableHead>
                )
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id + (r.country || "")}>
                {cols.map(([k]) => (
                  <TableCell
                    className={cn(
                      "text-muted-foreground",
                      ["title", "name", "role", "publisher", "field"].includes(
                        k,
                      ) && "whitespace-normal",
                      (k === "title" || k === "name") &&
                        "min-w-44 text-sm wrap-anywhere sm:min-w-56",
                      k === "role" && "min-w-48",
                      k === "id" &&
                        "max-sm:sticky max-sm:left-0 max-sm:bg-card",
                    )}
                    key={k}
                  >
                    {cell(view, r, k, params)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {!total && (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <SearchX />
              </EmptyMedia>
              <EmptyTitle>Нет записей по заданным условиям</EmptyTitle>
            </EmptyHeader>
            <Button variant="outline" asChild>
              <Link href={url(view)}>Сбросить фильтры</Link>
            </Button>
          </Empty>
        )}
        <CardFooter className="flex justify-between gap-2 border-t px-3 py-3 text-xs sm:px-5">
          <span className="text-muted-foreground">
            {total ? start + 1 : 0}–{start + rows.length} из {total}
          </span>
          <Pages {...{ view, params, page, pages, update }} />
        </CardFooter>
      </Card>
    </>
  )
}
