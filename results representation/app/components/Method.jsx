import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableRow,
  TableHead,
  TableHeader,
} from "@/components/ui/table"
import { Separator } from "@/components/ui/separator"

export function Method({ data, open }) {
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[1.35fr_1fr]">
      <Card className="gap-4">
        <CardHeader>
          <CardTitle>Как считаем документы и запуски</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 leading-relaxed text-muted-foreground">
          <h2 className="font-medium text-foreground">Год документа</h2>
          <p>
            Один код из двух листов — один документ. Сохраняем дату из таблицы,
            включая частичные даты. Для P07 это дата создания PDF. В отдельных
            записях дата относится к событию или редакции. ADD95 и ADD96 — два
            текста в одном файле.
          </p>
          <Separator />
          <h2 className="font-medium text-foreground">Год запуска</h2>
          <p>
            Для проекта берём начало работ, для соглашения — подписание, для
            серии диалогов — первую встречу. Многолетняя инициатива учитывается
            один раз. Подготовка, ежегодные отчёты, продления и новые заседания
            не добавляют запусков.
          </p>
          <p>
            Год относится к самой инициативе. Участие отдельной страны могло
            начаться позже. Региональные механизмы и стратегические партнёрства
            с цифровыми положениями включены в общий итог. Самостоятельно
            подписанные соглашения внутри широкой рамки имеют свой код.
          </p>
          <Separator />
          <h2 className="font-medium text-foreground">Связи с инициативами</h2>
          <p>
            Старые коды групп сохранены для поиска. Новые связи заданы вручную.
            Один документ может описывать несколько инициатив.
          </p>
          <Button
            variant="outline"
            onClick={() => open("initiatives", { status: "review" })}
          >
            Неустановленные запуски
          </Button>
        </CardContent>
      </Card>
      <Card className="gap-4">
        <CardHeader>
          <CardTitle>Доступ к источникам</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="leading-relaxed text-muted-foreground">
            Метки доступа показывают способ получения материала. Они не
            означают, что весь текст прочитан.
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Доступ</TableHead>
                <TableHead className="text-right">Документы</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {Object.entries(data.coverage).map(([k, v]) => (
                <TableRow key={k}>
                  <TableCell className="whitespace-normal">{k}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="link"
                      size="xs"
                      onClick={() => open("documents", { access: k })}
                    >
                      {v}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Button
            variant="outline"
            onClick={() => open("documents", { status: "limited" })}
          >
            Проверить доступ
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
