import { redirect } from "next/navigation";

// L'ancienne page « Paramétrage » est remplacée par /parametrage
export default function ScrapSetting() {
  redirect("/parametrage");
}
