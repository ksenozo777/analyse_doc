import Link from "next/link"
import { ArrowUpRight, Files, Flag, CalendarDays, Info } from "lucide-react"
import { Card, CardTitle, CardHeader, CardContent } from "@/components/ui/card"
import {
  Item,
  ItemGroup,
  ItemTitle,
  ItemContent,
  ItemActions,
} from "@/components/ui/item"
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
  TableFooter,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Chart } from "./AnnualChart"
import { series, url } from "../lib/catalog.mjs"

function Metric({ icon: Icon, label, value, href }) {
  const card = (
    <Card className="h-full justify-between gap-3 p-4 transition-colors group-hover:border-ring sm:p-5">
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground sm:text-sm">
        <Icon className="size-4 shrink-0" />
        {label}
        {href && <ArrowUpRight className="ml-auto hidden size-4 sm:block" />}
      </div>
      <strong
        className={
          href
            ? "text-2xl font-semibold tracking-tight lg:text-3xl"
            : "text-xl font-semibold tracking-tight xl:text-2xl"
        }
      >
        {value}
      </strong>
    </Card>
  )
  return href ? (
    <Link className="group" href={href}>
      {card}
    </Link>
  ) : (
    <div className="@max-2xl:col-span-2">{card}</div>
  )
}

export function Overview({ data, open, params }) {
  const period = params.period
  const scope = (initiative, year) => ({
    period,
    year,
    status: initiative ? "count" : undefined,
  })
  const review = [
    ["Есть прямая связь", data.direct, "documents", "direct"],
    ["Только тематическая связь", data.thematic, "documents", "thematic"],
    ["Нормативная основа", data.basis, "documents", "basis"],
    ["Документы о смежных инициативах", data.supplement, "documents", "supplement"],
    ...(data.context ? [["Без привязки", data.context, "documents", "context"]] : []),
    ["Инициативы, начатые до 2019 года", data.earlier, "initiatives", "earlier"],
    ["Проекты без подтверждённого года запуска", data.review, "initiatives", "review"],
  ]
  return (
    <>
      <p className="text-muted-foreground">
        Сотрудничество Японии с Вьетнамом и Сингапуром в области ИИ и
        кибербезопасности
      </p>
      <div className="grid grid-cols-2 gap-3 @2xl:grid-cols-3 xl:gap-5">
        <Metric
          icon={Files}
          label="Документы"
          value={data.documents}
          href={url("documents", scope(false))}
        />
        <Metric
          icon={Flag}
          label="Запуски инициатив"
          value={data.starts}
          href={url("initiatives", scope(true))}
        />
        <Metric
          icon={CalendarDays}
          label="Период анализа"
          value={period ? "06.2019 – 10.2026" : "2019 – 2026"}
        />
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.8fr)_minmax(315px,1fr)]">
        <Card className="min-w-0 gap-4">
          <CardHeader>
            <CardTitle>Динамика по годам</CardTitle>
          </CardHeader>
          <CardContent className="flex grow flex-col gap-5 max-sm:px-3">
            <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
              {series.map((l, i) => (
                <span className="flex items-center gap-2" key={l}>
                  <span
                    className={
                      i
                        ? "size-2.5 rounded-xs bg-chart-2"
                        : "size-2.5 rounded-xs bg-chart-1"
                    }
                  />
                  {l}
                </span>
              ))}
            </div>
            <Chart
              data={data}
              open={(target, { year }) =>
                open(target, scope(target === "initiatives", year))
              }
            />
          </CardContent>
        </Card>
        <Card className="min-w-0 gap-4 overflow-hidden pb-0">
          <CardHeader>
            <CardTitle>Годовые итоги</CardTitle>
          </CardHeader>
          <Table className="[&_td]:px-5 [&_th]:px-5 [&_tr>:not(:first-child)]:text-right">
            <TableHeader className="bg-muted/60">
              <TableRow>
                <TableHead>Год</TableHead>
                <TableHead>Документы</TableHead>
                <TableHead>Запуски</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.annual.map((x) => (
                <TableRow key={x.year}>
                  <TableCell>{x.year}</TableCell>
                  <TableCell>
                    <Link
                      aria-label={"Документы за " + x.year}
                      className="record-link"
                      href={url("documents", scope(false, x.year))}
                    >
                      {x.documents}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Link
                      aria-label={"Запуски за " + x.year}
                      className="record-link"
                      href={url("initiatives", scope(true, x.year))}
                    >
                      {x.starts}
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell>Всего</TableCell>
                <TableCell>{data.documents}</TableCell>
                <TableCell>{data.starts}</TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </Card>
      </div>
      {period && (
        <Alert>
          <Info />
          <AlertTitle>За пределами периода диплома</AlertTitle>
          <AlertDescription className="flex flex-wrap gap-4">
            {data.excluded.documents.map((k) => (
              <Link
                className="record-link"
                key={k}
                href={url("documents", {}, k)}
              >
                Документ {k}
              </Link>
            ))}
            {data.excluded.starts.map((k) => (
              <Link
                className="record-link"
                key={k}
                href={url("initiatives", {}, k)}
              >
                Запуск {k}
              </Link>
            ))}
          </AlertDescription>
        </Alert>
      )}
      <Card className="gap-3 pb-3">
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center justify-between gap-2">
            Связи во всей таблице
            {data.audit > 0 && (
              <Link className="record-link text-sm" href={url("documents", { status: "audit" })}>
                Повторная сверка · {data.audit}
              </Link>
            )}
          </CardTitle>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Каждый документ учтён один раз по своей дате. Если проект начался раньше
            или год запуска неизвестен, публикации о нём всё равно входят в итог за свой год.
          </p>
        </CardHeader>
        <ItemGroup className="grid px-2 lg:grid-cols-2">
          {review.map(([label, count, target, status]) => (
            <Item asChild size="sm" key={label} className="hover:bg-muted">
              <Link href={url(target, { status })}>
                <ItemContent>
                  <ItemTitle>{label}</ItemTitle>
                </ItemContent>
                <ItemActions>
                  <Badge variant="secondary">{count}</Badge>
                  <ArrowUpRight className="size-4 text-muted-foreground" />
                </ItemActions>
              </Link>
            </Item>
          ))}
        </ItemGroup>
      </Card>
    </>
  )
}
