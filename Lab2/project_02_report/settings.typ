/*
Global settings & wrapper function
*/

#let i18n = (
  en: (
    vnuhcm: "VIETNAM NATIONAL UNIVERSITY, HO CHI MINH CITY",
    uni: "UNIVERSITY OF SCIENCE",
    faculty: "FACULTY OF INFORMATION TECHNOLOGY",
    project_report: "PROJECT REPORT",
    course: "Course",
    topic: "Topic",
    members: "Project members",
    supervisors: "Supervisors",
    location: "Ho Chi Minh City"
  ),
  vi: (
    vnuhcm: "ĐẠI HỌC QUỐC GIA TP. HỒ CHÍ MINH",
    uni: "TRƯỜNG ĐẠI HỌC KHOA HỌC TỰ NHIÊN",
    faculty: "KHOA CÔNG NGHỆ THÔNG TIN",
    project_report: "BÁO CÁO ĐỒ ÁN MÔN HỌC",
    course: "Môn học",
    topic: "Đề tài",
    members: "Sinh viên thực hiện",
    supervisors: "Giảng viên hướng dẫn",
    location: "TP. Hồ Chí Minh"
  )
)
/*
Document global config. Should be on the top-most for document-wise effect
Usage example: #show: global_config.with(lang: GLOBAL_LANGUAGE)
*/
#let global_config(lang: "en", body) = {
  set heading(
    numbering: "1.1.1.1.1.1.1.1.",
  )
  show heading: set block(below: 1em)

  set list(marker: ([--], [+]))
  
  set enum(
    numbering: "1.",
    indent: 1em
  )
  
  set par(
    justify: true,
  )
  
  set text(font: "New Computer Modern", size: 11pt, lang: lang)
  
  show link: set text(fill: blue)

  body
}

/*
Page config: Settings for page other than the frontpage
Usage example:
#show: page_config.with(
  header_left: "Computational Thinking",
  header_right: "The Right Type"
)
*/
#let page_config(
  header_left: "",
  header_right: "",
  body
) = {
  counter(page).update(1)
  set page(
    "a4", 
    margin: (top: 2cm, bottom: 2cm, left: 2cm, right: 2cm),
    footer: context [
      #set align(center)
      #set text(10pt)
      #counter(page).display()
    ],
    header: context [
      #set text(8pt, gray)
      #grid(
        columns: (1fr, 1fr),
        align(left)[#header_left],
        align(right)[#header_right]
      )
      #line(length: 100%, stroke: 2.0pt + gray)
    ],
  )
  body
}

/*
Heading wrapper: Wrap indented content together with header 
*/
#let heading_wrapper(body, title: "Sample Title", level: 2, target: none) = {
  v(0.5em)
  let indent_size = (level - 1) * 0em
  pad(left: indent_size)[
    #heading(title, level: level) #if target != none { label(target) }
    #body
  ]
}

#let date_location(location: "Sample location", lang: "en") = {
  if(lang == "vi") {
    let month_vi = (
      "tháng 1",
      "tháng 2",
      "tháng 3",
      "tháng 4",
      "tháng 5",
      "tháng 6",
      "tháng 7",
      "tháng 8",
      "tháng 9",
      "tháng 10",
      "tháng 11",
      "tháng 12",
    )
    let month_str = month_vi.at(datetime.today().month()-1)
    let year_str = datetime.today().year()
    [
      #location, #month_str năm #year_str
    ]
  } else {
    let date = datetime.today().display("[month repr:long] [year]")
    [
      #location, #date
    ]
  }
}

/*
Front page config
*/
#let frontpage(
  lang: "en",
  course: "",
  topic: "",
  students_list: (),
  lecturers_list: ()
) = {
  set text(
    size: 14pt,
  )

  let dict = i18n.at(lang)
  
  align(center)[
    #set text(weight: "bold", size: 14pt)
    #dict.vnuhcm \
    #dict.uni \
    #dict.faculty
  ]
  v(2em)
  align(center)[
    #image("assets/hcmus.png", width: 40%)
  ]
  v(2em)
  line(length: 100%, stroke: 0.5pt)
  v(0.5em)
  align(center)[
    #text(size: 24pt, weight: "bold")[#dict.project_report] \
    #v(0.1pt)
    #text(size: 14pt)[*#dict.course:* #course] \
    #v(0.1pt)
    #text(size: 14pt)[*#dict.topic:* #topic]
    #v(0.1pt)
  ]
  v(0.5em)
  line(length: 100%, stroke: 0.5pt)

  grid(
    columns: (1fr, 1fr),
    gutter: 2em,
    [
      #set align(left)
      _#dict.members:_ \
      #students_list.join(linebreak())
    ],
    [
      #set align(right)
      _#dict.supervisors:_ \
      #lecturers_list.join(linebreak())
    ]
  )

  v(1fr)
  align(center)[
    #date_location(location: dict.location, lang: lang)
  ]
  
  pagebreak()
}

// bảng
/*
Table with auto numbering
Usage example:
#table_wrapper(
  columns: (auto, 1fr, 1fr, 1fr),
  header: ("No.", "A", "B", "C"),
  rows: (
    ("object 1", "object 2", "object 3"),
    ("object 1", "object 5", "object 6"),
  )
)
Notice foreach row there are only 3 entries while there are 4 columns
*/

#let caption_config(it) = {
  set align(center)
  set text(style: "italic", fill: rgb("#444444"), size: 0.9em)
  
  // In đậm phần "Hình X:" hoặc "Figure X:"
  strong[#it.supplement #it.counter.display(it.numbering):]
  
  // Khoảng trắng và nội dung caption in thường (hoặc in nghiêng tùy bạn)
  [ ]
  it.body
}
  
#let table_wrapper(
  columns: (auto, 1fr), 
  header: (), 
  rows: (),
  caption: none,
  label: none,
  lang: "en"
) = {
  let supplement = [Table]
  if (lang == "vi") {
    supplement = [Bảng]
  }
  show figure.caption: caption_config
  show figure: set block(breakable: true)

  let fig = figure(
    table(
      columns: columns,
      inset: 10pt,
      align: (col, row) => if row == 0 or col == 0 { center + horizon } else { left + horizon },
      fill: (col, row) => if row == 0 { gray.lighten(75%) },
      ..header.map(h => [*#h*]),
      // ..rows.flatten()
      //Map hàng và tự động đánh số thứ tự
      ..rows.enumerate().map(((i, row)) => (
        [#(i + 1)], // Số thứ tự
        ..row
      )).flatten()
    ),
    caption: caption,
    kind: table,
    supplement: supplement,
  )

  // SỬA TẠI ĐÂY: Dùng phép cộng (fig + label) thay vì gọi hàm label(fig)
  if label != none {
    [#fig #label]
  } else {
    fig
  }
}

/// table_merge_wrapper - Hỗ trợ gộp ô (rowspan) ở cột đầu tiên
///
/// Cấu trúc `rows`:
/// Mỗi phần tử là một group: (group_label, sub_rows)
///   - group_label: nội dung ô gộp (string hoặc content)
///   - sub_rows: mảng các hàng con, mỗi hàng là mảng các ô còn lại
///
/// Ví dụ:
/// rows: (
///   ("PSO", (
///     ("n_particles", "30", "Số hạt trong bầy đàn"),
///     ("w",           "0.7", "Hệ số quán tính"),
///   )),
///   ("ACO", (
///     ("n_ants",       "30", "Số kiến"),
///     ("archive_size", "50", "Kích thước kho"),
///   )),
/// )

// Wrapper an toàn: tự split group nếu rowspan > ngưỡng an toàn
#let table_merge_wrapper(
  columns: (auto, auto, auto, 1fr),
  header: (),
  rows: (),
  caption: none,
  label: none,
  lang: "en",
  use_rowspan: false,  // Bật lên nếu bảng ngắn, không qua trang
) = {
  let supplement = [Table]
  if lang == "vi" { supplement = [Bảng] }

  let flat = ()
  for group in rows {
    let (group_label, sub_rows) = group
    let count = sub_rows.len()
    for (i, sub_row) in sub_rows.enumerate() {
      flat.push((group_label, sub_row, i == 0, i == count - 1, count))
    }
  }
  let total = flat.len()

  show figure.caption: caption_config
  
  let fig = figure(
    table(
      columns: columns,
      inset: (x: 8pt, y: 6pt),
      align: (col, row) => if row == 0 { center + horizon } else { horizon },
      stroke: none,

      table.hline(stroke: 1pt),
      ..header.map(h => table.cell[*#h*]),
      table.hline(stroke: 0.8pt),

      ..flat.enumerate().map(((idx, item)) => {
        let (group_label, sub_row, is_first, is_last, span) = item

        let separator = if is_first and idx != 0 {
          (table.hline(stroke: 0.5pt),)
        } else {
          ()
        }

        let label_cell = if use_rowspan {
          // Dùng rowspan: chỉ thêm ô ở hàng đầu của nhóm
          if is_first {
            (table.cell(rowspan: span, align: center + horizon)[#group_label],)
          } else {
            ()  // Bỏ qua, đã được cover bởi rowspan
          }
        } else {
          // Không rowspan: hiện nhãn ở hàng đầu, hàng sau để trống
          (table.cell(align: center + horizon)[#if is_first [#group_label] else []],)
        }

        let data_cells = sub_row.map(c => table.cell[#c])

        (..separator, ..label_cell, ..data_cells)
      }).flatten(),

      table.hline(stroke: 1pt),
    ),
    caption: caption,
    kind: table,
    supplement: supplement,
  )

  if label != none {
    [#fig #label]
  } else {
    fig
  }
}

// ảnh

/*
// 1 ảnh (như cũ)
#figure_wrapper(
  paths: "chart.png",
  width: 80%,
  caption: [Biểu đồ kết quả],
)

// 2 ảnh cạnh nhau, width riêng, caption con "(a)" "(b)"
#figure_wrapper(
  paths: ("img1.png", "img2.png"),
  widths: (90%, 90%),
  captions: ("(a) Phương pháp A", "(b) Phương pháp B"),
  caption: [So sánh hai phương pháp],
  columns: 2,
)

// 4 ảnh dạng lưới 2x2
#figure_wrapper(
  paths: ("a.png", "b.png", "c.png", "d.png"),
  width: 90%,
  captions: ("(a)", "(b)", "(c)", "(d)"),
  caption: [Kết quả thực nghiệm],
  columns: 2,
)
*/
#let figure_wrapper(
  paths: (),        // Mảng path: ("a.png", "b.png") hoặc 1 string "a.png"
  captions: (),     // Mảng caption tương ứng, hoặc 1 caption dùng chung
  widths: (),       // Mảng width tương ứng, hoặc 1 width dùng chung
  caption: none,    // Caption chung cho cả figure (khi nhiều ảnh)
  width: 80%,       // Width mặc định nếu widths không truyền
  label: none,
  lang: "en",
  columns: 1,       // Số cột hiển thị ảnh
) = {
  let supplement = [Figure]
  if lang == "vi" { supplement = [Hình] }
  show figure.caption: caption_config

  // Chuẩn hoá paths thành array
  let path_list = if type(paths) == str { (paths,) } else { paths }

  // Chuẩn hoá widths: nếu truyền 1 giá trị thì dùng chung cho tất cả
  let width_list = if type(widths) == ratio or type(widths) == relative {
    path_list.map(_ => widths)
  } else if widths == () {
    path_list.map(_ => width)
  } else {
    widths
  }

  // Chuẩn hoá captions con (dùng khi muốn ghi chú riêng từng ảnh, vd: "(a)", "(b)")
  let caption_list = if captions == () {
    path_list.map(_ => none)
  } else if type(captions) != array {
    path_list.map(_ => captions)
  } else {
    captions
  }

  // show figure.caption: set text(style: "italic", fill: rgb("#444444"))
  // show figure.caption: it => {
  //   set text(style: "italic", fill: rgb("#444444")) // Kết hợp đổi màu nếu muốn
  //   strong[#it.supplement #it.counter.display(it.numbering):]
  //   [ ]
  //   it.body
  // }

  show figure.caption: caption_config

  let fig = figure(
    grid(
      columns: columns,
      gutter: 12pt,
      ..path_list.enumerate().map(((i, p)) => {
        let w = width_list.at(i)
        let cap = caption_list.at(i)
        if cap != none {
          align(center)[
            #image(p, width: w)
            #v(4pt)
            #text(size: 0.85em)[#cap]
          ]
        } else {
          image(p, width: w)
        }
      })
    ),
    caption: caption,
    kind: image,
    supplement: supplement,
  )

  if label != none {
    [#fig #label]
  } else {
    fig
  }
}

// for Futoshiki's game
#let constraint(content, x: 0pt, y: 0pt) = {
  place(center + horizon, dx: x, dy: y, text(red, size: 20pt, content))
}