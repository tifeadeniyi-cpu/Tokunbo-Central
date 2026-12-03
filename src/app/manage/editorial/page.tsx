import { redirect } from "next/navigation";

/** Editorial & Media became Content & Media. Old links keep working. */
export default function Editorial() {
  redirect("/manage/content/");
}
