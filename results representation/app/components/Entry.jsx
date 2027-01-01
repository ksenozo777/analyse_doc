import Link from "next/link"
import { ArrowLeft, ArrowUpRight, Info } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table"
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Separator } from "@/components/ui/separator"
import { listContext, statuses, url, titles, launchLabel, linkType, linkLabels } from "../lib/catalog.mjs"

function Source({ href, children }) {
  return href ? (
    <Button asChild variant="outline">
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}
        <ArrowUpRight />
      </a>
    </Button>
  ) : null
}

export function Entry({ view, params, data: { record: r, related } }) {
  const doc = view === "documents"
  const other = doc ? "initiatives" : "documents"
  const { origin, filters, relatedParams } = listContext(view, params)
  const meta = doc
    ? [
        ["Дата документа", r.date],
        ["Издатель", r.publisher],
        ["Вид документа", r.kind],
        ["Тематика", r.field],
        ["Упомянутые страны", r.location],
        ["Лист", r.sheet],
        ["Группы", r.groups.join(" / ")],
        ["Доступ", r.access],
      ]
    : [
        [
          r.status === "supplement" && !r.year ? "Дата события" : "Год запуска",
          r.status === "supplement" && !r.year ? r.eventDate : launchLabel(r),
        ],
        ["Статус", statuses[r.status]],
        ["Формат", r.scope],
        ["Событие", r.event],
        ["Дата события", r.status === "supplement" && !r.year ? null : r.eventDate],
        [
          "Основной документ",
          <Link className="record-link" href={url("documents", relatedParams, r.source)}>
            {r.source}
          </Link>,
        ],
      ]
  return (
    <>
      <Button size="sm" className="-ml-2 self-start" variant="ghost" asChild>
        <Link href={url(origin, filters)}>
          <ArrowLeft /> {titles[origin]}
        </Link>
      </Button>
      <div className="space-y-2">
        <Badge variant="secondary" className="font-mono">
          {r.id}
        </Badge>
        <h1 className="wrap-anywhere">{r.title || r.name}</h1>
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[1.55fr_1fr] lg:grid-rows-[auto_1fr]">
        <Card className="gap-4">
          <CardHeader>
            <CardTitle>
              {doc ? "Краткое описание" : r.status === "supplement" ? "Почему отдельно от запусков" : "Основание датировки"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 leading-relaxed text-muted-foreground">
            <p>{doc ? r.summary : r.note}</p>
            {doc && r.note && (r.audit ? (
              <Alert>
                <Info />
                <AlertTitle>{linkLabels[linkType(r)]}</AlertTitle>
                <AlertDescription>{r.note}</AlertDescription>
              </Alert>
            ) : <p>{r.note}</p>)}
            {r.context && (
              <Alert>
                <Info />
                <AlertTitle>Без привязки</AlertTitle>
                <AlertDescription>{r.context}</AlertDescription>
              </Alert>
            )}
            <div className="flex flex-wrap gap-2">
              <Source
                href={doc ? r.url : related.find((d) => d.id === r.source)?.url}
              >
                {doc ? "Оригинал" : "Документ " + r.source}
              </Source>
              <Source href={r.alt || r.reference}>
                {doc ? "Другой источник" : "Дополнительный источник"}
              </Source>
            </div>
            {Object.entries(r.participation || {}).map(([country, x]) => (
              <div key={country} className="space-y-2">
                <Separator />
                <p className="font-medium text-foreground">
                  {country} · {x.date}
                </p>
                <p>
                  {x.role}{" "}
                  <Link
                    className="record-link"
                    href={url("documents", relatedParams, x.source)}
                  >
                    {x.source}
                  </Link>
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card className="gap-3 lg:col-start-2 lg:row-start-1 lg:row-span-2">
          <CardHeader>
            <CardTitle>Сведения</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="divide-y">
              {meta.map(([k, v]) =>
                v ? (
                  <div
                    key={k}
                    className="flex justify-between gap-4 py-2.5 text-[13px]"
                  >
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="max-w-3/5 text-right font-medium wrap-anywhere">
                      {v}
                    </dd>
                  </div>
                ) : null,
              )}
            </dl>
          </CardContent>
        </Card>
        <Card className="min-w-0 gap-4 overflow-hidden pb-0">
          <CardHeader>
            <CardTitle>
              {doc ? "Связанные инициативы" : "Связанные документы"}{" "}
              <Badge variant="secondary">{related.length}</Badge>
            </CardTitle>
          </CardHeader>
          {related.length ? (
            <Table className="[&_td]:px-4 [&_td]:py-3 [&_th]:px-4">
              <TableHeader className="bg-muted/60">
                <TableRow>
                  <TableHead>Код</TableHead>
                  <TableHead>{doc ? "Запуск" : "Дата"}</TableHead>
                  <TableHead>Название</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {related.map((x) => (
                  <TableRow key={x.id}>
                    <TableCell>
                      <Link
                        className="record-code record-link"
                        href={url(other, relatedParams, x.id)}
                      >
                        {x.id}
                      </Link>
                    </TableCell>
                    <TableCell className="text-[13px] text-muted-foreground">
                      {x.date || launchLabel(x)}
                    </TableCell>
                    <TableCell className="min-w-44 whitespace-normal">
                      <Link className="record-link" href={url(other, relatedParams, x.id)}>
                        {x.title || x.name}
                      </Link>
                      {r.basisLinks?.[x.id] && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Нормативная основа · подтверждение{" "}
                          <Link className="record-link" href={url("documents", relatedParams, r.basisLinks[x.id])}>
                            {r.basisLinks[x.id]}
                          </Link>
                        </p>
                      )}
                      {(doc ? x : r).status === "supplement" && (
                        <p className="mt-1 text-xs text-muted-foreground">Смежная инициатива · вне подсчёта запусков</p>
                      )}
                      {r.contextLinks?.[x.id] && (
                        <div className="mt-2 space-y-1">
                          <Badge variant="outline">Тематическая связь</Badge>
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            {r.contextLinks[x.id]}
                          </p>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>Связи не установлены</EmptyTitle>
              </EmptyHeader>
            </Empty>
          )}
        </Card>
      </div>
    </>
  )
}
