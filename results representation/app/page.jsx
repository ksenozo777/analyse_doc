import { Suspense } from "react"
import Workspace from "./components/Workspace"
import { Loading } from "./components/Loading"

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Workspace />
    </Suspense>
  )
}
