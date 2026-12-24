#import "settings.typ": *

#let GLOBAL_LANGUAGE = "vi"

#show: global_config.with(lang: GLOBAL_LANGUAGE)

#frontpage(
  lang: GLOBAL_LANGUAGE,
  course: "Nhập môn Mã hóa Mật mã",
  topic: "ỨNG DỤNG CHIA SẺ GHI CHÚ BẢO MẬT (SECURENOTE)",
  students_list: (
    "Vũ Trần Minh Hiếu (24127003)",
    "Lê Minh Đức (24127025)",
    "Trần Viết Bảo (24127270)",
  ),
  lecturers_list: (
    "Thầy Nguyễn Đình Thúc",
    "Thầy Trần Hải Anh Điền",
  )
)

#show: page_config.with(
  header_left: "Nhập môn Mã hóa Mật mã",
  header_right: "ỨNG DỤNG CHIA SẺ GHI CHÚ BẢO MẬT"
)

#show outline.entry: it => {
  if it.element.func() == heading and it.level == 1 {
    set block(above: 1em)
    strong(it)
  } else {
    it
  }
}

#outline(title: "MỤC LỤC", indent: 1.5em)
#pagebreak()

#{
  show link: set text(fill: black)
  show outline.entry.where(level: 1): it => {
    let el = it.element
    context {
      let num = el.caption.counter.at(el.location()).first()
      text(fill: black, link(el.location())[
        #strong[#el.supplement #num]: #el.caption.body
        #box(width: 1fr, repeat[. #h(0.2em)])
        #it.page()
      ])
      linebreak()
    }
  }
  outline(
    title: "DANH SÁCH BẢNG",
    target: figure.where(kind: table),
    indent: 1.5em,
  )
  pagebreak()

  outline(
    title: "DANH SÁCH ẢNH",
    target: figure.where(kind: image),
    indent: 1.5em,
  )
  pagebreak()
}

#include "content/info.typ"
#include "content/overview.typ"
#include "content/architecture.typ"
#include "content/implementation.typ"
#include "content/challenges.typ"
#include "content/testing.typ"
#include "content/future.typ"

#pagebreak()
#bibliography("main.bib", title: "TÀI LIỆU THAM KHẢO", style: "ieee")
