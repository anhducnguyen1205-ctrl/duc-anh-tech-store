from pathlib import Path
import sys, re, os, csv, json, statistics
D=Path(__file__).resolve().parent
DATA=D.parent
from docx import Document
from cover_frame import cover_frame
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm,Pt,RGBColor
from docx.enum.style import WD_STYLE_TYPE
from docx.enum.text import WD_TAB_ALIGNMENT as TA, WD_TAB_LEADER as TL
from docx.opc.constants import RELATIONSHIP_TYPE as RT
from docx.enum.table import WD_TABLE_ALIGNMENT,WD_CELL_VERTICAL_ALIGNMENT
from itertools import count
d=Document();font='Times New Roman';ch=0;nums=count(100)
def node(tag,**kwargs):
 e=OxmlElement('w:'+tag)
 for k,v in kwargs.items():e.set(qn('w:'+k),str(v))
 return e
def sty(name,size,bold=False,italic=False,align=0,line=1.5,before=0,after=0,left=0):
 st=d.styles[name] if name in d.styles else d.styles.add_style(name,WD_STYLE_TYPE.PARAGRAPH)
 if name!='Normal':st.base_style=d.styles['Normal']
 r=st.font
 r.name=font;r.size=Pt(size);r.bold=bold;r.italic=italic;r.color.rgb=RGBColor(0,0,0)
 fonts=st.element.get_or_add_rPr().find(qn('w:rFonts'))
 for k in list(fonts.attrib):
  if 'theme' in k.lower():del fonts.attrib[k]
 for k in ['ascii','hAnsi','cs','eastAsia']:fonts.set(qn('w:'+k),font)
 a=st.paragraph_format;a.line_spacing=line;a.space_before=Pt(before);a.space_after=Pt(after);a.left_indent=Cm(left);a.first_line_indent=Cm(0);a.alignment=align
 a.widow_control=True
 return st
sty('Normal',13,align=3)
d.styles['Normal'].element.get_or_add_rPr().append(node('lang',val='vi-VN'))
for lev in (1,2,3):
 a=sty('Heading '+str(lev),18 if lev==1 else 13,True,False,1 if lev==1 else 0,1.5,0 if lev==1 else 5,9 if lev==1 else 0,1 if lev==3 else 0)
 a.paragraph_format.keep_with_next=True;a.paragraph_format.keep_together=True
for nam,ali in [('TenBang',0),('TenHinh',1)]:
 st=sty(nam,13,True,True,ali,1.1,5,6)
for nam,left in [('TOC 1',0),('TOC 2',.48),('TOC 3',1.1),('Table of Figures',0)]:
 st=sty(nam,13,nam=='TOC 1',False,0,1.15,0,3,left)
 st.paragraph_format.tab_stops.add_tab_stop(Cm(15.96),TA.RIGHT,TL.DOTS)
 st.paragraph_format.keep_with_next=False
def section(fmt=''):
 s=d.add_section() if fmt else d.sections[0]
 s.page_width=Cm(21);s.page_height=Cm(29.7);s.top_margin=Cm(2);s.bottom_margin=Cm(2);s.left_margin=Cm(3);s.right_margin=Cm(2);s.footer_distance=Cm(1.27)
 if fmt:
  s.footer.is_linked_to_previous=False
  s._sectPr.insert_element_before(node('pgNumType',fmt=fmt,start=1),'w:cols','w:docGrid')
  a=s.footer.paragraphs[0];a.alignment=1;a.paragraph_format.line_spacing=1
  field(a,'PAGE','1')
  prev=d.paragraphs[-1];form=prev.paragraph_format;form.line_spacing=Pt(1);form.space_before=Pt(0);form.space_after=Pt(0)
  prev._p.get_or_add_pPr().append(node('rPr'));prev._p.pPr[-1].append(node('sz',val='2'))
def field(p,instr,cached=''):
 p.add_run()._r.append(node('fldChar',fldCharType='begin'))
 cmd=node('instrText');cmd.set(qn('xml:space'),'preserve');cmd.text=' '+instr+' ';p.add_run()._r.append(cmd)
 p.add_run()._r.append(node('fldChar',fldCharType='separate'))
 p.add_run(cached)
 p.add_run()._r.append(node('fldChar',fldCharType='end'))
def key(t):return ('HB' if t.startswith('Hình') else 'BB')+t.split()[1].replace('.','_')
def txt(p,t):
 for x in re.split(r'((?:Hình|Bảng) \d+\.\d+)',t):
  if re.fullmatch(r'(Hình|Bảng) \d+\.\d+',x):field(p,'REF '+key(x)+r' \h',x)
  elif x:p.add_run(re.sub(r'(?<=\d) (?=ms\b|W\b|GHz\b|g\b|đồng\b)', '\u00a0', x))
def para(t='',align=3,first=0,sz=None,bold=False,italic=False,line=1.5,before=0,after=0,br=False,keep=False,left=0):
 p=d.add_paragraph();a=p.paragraph_format;a.first_line_indent=Cm(first);a.left_indent=Cm(left);a.alignment=align;a.line_spacing=line;a.space_before=Pt(before);a.space_after=Pt(after);a.page_break_before=br;a.keep_with_next=keep
 txt(p,t)
 for r in p.runs:
  if sz:r.font.size=Pt(sz)
  if bold:r.bold=True
  if italic:r.italic=True
 return p
def P(t,**kw):return para(t,first=1,**kw)
def body(t):
 for s in t.strip().split('\n'):
  if not s.strip():continue
  if s.startswith('– '):
   p=para(s.strip(),first=-.6,left=.6,after=3)
   p.paragraph_format.keep_together=True
  else:P(s.strip())
def note(s):
 last=d._element.body[-2]
 if last.tag==qn('w:tbl'):
  for cell in d.tables[-1].rows[-1].cells:
   cell.paragraphs[-1].paragraph_format.keep_with_next=True
 p=para(s,align=0,sz=11.5,italic=True,line=1.14,before=4,after=5)
 p.paragraph_format.keep_together=True
def sub(s,br=False):para(s,0,bold=True,before=6,br=br,keep=True)
def h(t,l=2,br=False):
 a=d.add_paragraph(t,style='Heading '+str(l));a.paragraph_format.page_break_before=br
 return a
def chapter(n,t):
 global ch;ch=n
 h('CHƯƠNG '+str(n)+'. '+t,1,n!=1)
def H(t,br=False):h(t,2,br)
def S(t,br=False):h(t,3,br)
def cap(k,n,name):
 p=d.add_paragraph(style='TenHinh' if k=='Hình' else 'TenBang')
 no=str(next(nums));label=f'{k} {n}'
 p._p.append(node('bookmarkStart',id=no,name=key(label)))
 p.add_run(label)
 p._p.append(node('bookmarkEnd',id=no))
 p.add_run('. '+name);p.paragraph_format.keep_together=True
 p.paragraph_format.keep_with_next=k=='Bảng'
def pic(n,name,src,w=15.95):
 p=para('',1,line=1,before=5,keep=True)
 shape=p.add_run().add_picture(str(D/(src if src.endswith('.jpg') else src+'.png')),width=Cm(w));shape._inline.docPr.set('descr',name)
 cap('Hình',n,name)
def tb(data,widths,sz=12,sp=3.8,head=True,aligns='',strong=False):
 rows=[s.strip().split('|')for s in data.strip().split('\n')] if isinstance(data,str) else data
 tbl=d.add_table(rows=0,cols=len(widths));tbl.autofit=False;tbl.alignment=WD_TABLE_ALIGNMENT.CENTER
 widths=[x*15.95/sum(widths)for x in widths]
 for col,w in zip(tbl.columns,widths):col.width=Cm(w)
 for i,row in enumerate(rows):
  assert len(row)==len(widths),row
  r=tbl.add_row()
  trp=r._tr.get_or_add_trPr()
  trp.append(node('cantSplit'))
  if i==0 and head:trp.append(node('tblHeader'))
  for j,(cell,v) in enumerate(zip(r.cells,row)):
   cell.width=Cm(widths[j]);cell.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER
   a=cell.paragraphs[0];form=a.paragraph_format;form.alignment=int(aligns[j])if aligns else 0
   form.space_before=Pt(sp);form.space_after=Pt(sp);form.line_spacing=1.09;form.keep_together=True;form.keep_with_next=(i<len(rows)-1)
   run=a.add_run(str(v));run.bold=(i==0 and head) or (strong and i==len(rows)-1) or (not head and j==0);run.font.size=Pt(sz)
   bo=node('tcBorders')
   if i==0 and head:bo.append(node('top',val='single',sz=10,color='192C3B'))
   if head:
    t=i in [0,len(rows)-1]
    bo.append(node('bottom',val='single',sz=8 if t else 4,color='233746' if t else 'B0BBC2'))
   cell._tc.get_or_add_tcPr().append(bo)
 return tbl
def table(n,name,rows,widths,sz=12,sp=3.8,**k):
 cap('Bảng',n,name);tb(rows,widths,sz,sp,**k)
def toc(st=''):
 p=para('',align=0,line=1.1)
 field(p,r'TOC \h \z \t "'+st+',1"' if st else r'TOC \o "1-3" \h \z \u','')
def link(p,url,label=None):
 h=node('hyperlink');h.set(qn('r:id'),p.part.relate_to(url,RT.HYPERLINK,is_external=True))
 r=node('r');pr=node('rPr');pr.append(node('color',val='174F68'));r.append(pr)
 t=node('t');t.text=label or url;r.append(t);h.append(r);p._p.append(h)
def bib(s,url='',online=False,en_online=False):
 p=para('',0,first=-.8,left=.8,sz=12.5,line=1.08,after=3.5);p.paragraph_format.keep_together=True
 for i,bit in enumerate(s.split('*')):
  r=p.add_run(bit);r.italic=i%2==1;r.font.size=Pt(12.5)
 if url:
  if online or en_online:
   r1=p.add_run('<');r1.font.size=Pt(12.5);link(p,url);r2=p.add_run('>.');r2.font.size=Pt(12.5)
  else:link(p,url)
 if online:r3=p.add_run(' [Truy cập ngày 26/12/2026].');r3.font.size=Pt(12.5)
 if en_online:r3=p.add_run(' [Accessed 26 December 2026].');r3.font.size=Pt(12.5)
def eq(expr,num):
 p=para('\t'+expr+'\t'+num,0,line=1.4,before=5,after=6)
 ts=p.paragraph_format.tab_stops
 ts.add_tab_stop(Cm(8.0),TA.CENTER)
 ts.add_tab_stop(Cm(15.95),TA.RIGHT)
 return p
def center(t,sz=13,bold=True,**kw):return para(t,1,sz=sz,bold=bold,**kw)
topic='Xây dựng website thương mại điện tử kinh doanh thiết bị và phụ kiện công nghệ tích hợp trợ lý AI tư vấn'
title='XÂY DỰNG WEBSITE THƯƠNG MẠI ĐIỆN TỬ\nKINH DOANH THIẾT BỊ VÀ PHỤ KIỆN CÔNG NGHỆ\nTÍCH HỢP TRỢ LÝ AI TƯ VẤN'
c=d.core_properties;c.author='Nguyễn Đức Anh';c.title=topic;c.subject='Tiểu luận tốt nghiệp ngành Hệ thống Thông tin • DH23HM';c.keywords='Thương mại điện tử, tư vấn hội thoại, PostgreSQL, Đức Anh Tech';c.comments=''
for c in d.settings.element.findall('.//'+qn('w:compatSetting')):
 if c.get(qn('w:name'))=='compatibilityMode':c.set(qn('w:val'),'15')
d.settings.element.append(node('doNotAutoCompressPictures'))
section()
cover=center('BỘ GIÁO DỤC VÀ ĐÀO TẠO\nTRƯỜNG ĐẠI HỌC NÔNG LÂM THÀNH PHỐ HỒ CHÍ MINH',14,line=1.42,before=24,after=24)
cover.add_run()._r.append(cover_frame(1))
center('',line=1,after=40).add_run().add_picture(str(D/'1_image1.png'),width=Cm(3.25))
center('TIỂU LUẬN TỐT NGHIỆP',24,line=1.15,after=30)
center(title,16,line=1.5,after=60)
for k,v in [('Họ và tên sinh viên','NGUYỄN ĐỨC ANH'),('Mã số sinh viên','23166003'),('Lớp','DH23HM'),('Ngành','Hệ thống Thông tin'),('Niên khóa','2023 – 2027')]:
 a=para(k+':\t'+v,0,sz=13,bold=True,line=1.45,after=3,left=3.5);a.paragraph_format.tab_stops.add_tab_stop(Cm(8.1))
center('Tháng 3/2027',14,line=1.4,before=132,after=0)
para('',br=True,keep=True).paragraph_format.line_spacing=Pt(22)
inner_cover=center(title,15.5,line=1.5,after=72)
inner_cover.add_run()._r.append(cover_frame(2))
center('Tác giả',14,False,line=1.4,after=8)
center('NGUYỄN ĐỨC ANH',14,line=1.4,after=78)
center('Tiểu luận được đệ trình để đáp ứng yêu cầu\ncấp bằng Kĩ sư ngành Hệ thống Thông tin',13,False,line=1.45,after=82)
gv1,gv2='GS.TS. Nguyễn Kim Lợi','ThS. Phan Thị Hà'
for row,bold,gap in [('Giảng viên hướng dẫn 1\tGiảng viên hướng dẫn 2',False,8),
                     (f'{gv1}\t{gv2}',True,196)]:
 p=para('\t'+row,0,sz=14,bold=bold,line=1.4,after=gap)
 for pos in (4,12):
  p.paragraph_format.tab_stops.add_tab_stop(Cm(pos),TA.CENTER)
center('Tháng 3 năm 2027',14,line=1.4,after=0)
section('lowerRoman')
h('LỜI CẢM ƠN',1)
body(f"""Tôi xin chân thành cảm ơn {gv1} và {gv2} đã hướng dẫn tôi trong suốt quá trình thực hiện tiểu luận tốt nghiệp về xây dựng website kinh doanh thiết bị và phụ kiện công nghệ tích hợp trợ lý tư vấn.
Tôi xin cảm ơn quý thầy cô Khoa Môi trường và Tài nguyên, Trường Đại học Nông Lâm Thành phố Hồ Chí Minh đã trang bị cho tôi kiến thức về phân tích hệ thống, cơ sở dữ liệu và phát triển ứng dụng. Trong quá trình thực hiện đề tài, tôi có cơ hội vận dụng những kiến thức này để xây dựng và kiểm thử một hệ thống bán lẻ.
Tôi trân trọng cảm ơn gia đình và bạn bè đã động viên, hỗ trợ tôi trong suốt quá trình học tập và hoàn thành tiểu luận.
Tôi mong nhận được ý kiến đóng góp của quý thầy cô để tiếp tục hoàn thiện hệ thống và phương pháp đánh giá chất lượng tư vấn.""")
for i,v in enumerate(['Nguyễn Đức Anh','Khoa Môi trường và Tài nguyên','Trường Đại học Nông Lâm TP. Hồ Chí Minh','Số điện thoại: 0385133564','Email: 23166003@st.hcmuaf.edu.vn']):
 para(v,align=2,bold=i==0,before=52 if not i else 0)
h('TÓM TẮT',1,True)
body(f"""Đề tài “{topic}” nhằm giúp người mua lựa chọn sản phẩm theo nhu cầu và ngân sách, đồng thời kiểm tra tính nhất quán giữa lời tư vấn, mặt hàng được gợi ý và đơn đặt mua.
Nghiên cứu sử dụng cửa hàng mô phỏng Đức Anh Tech tại Thành phố Hồ Chí Minh với 56 mã hàng thuộc bảy nhóm. Hai giao diện mua hàng và quản trị dùng chung dịch vụ FastAPI và cơ sở dữ liệu PostgreSQL. Thực nghiệm tháng 12/2026 gồm kiểm thử chức năng, thử đặt hàng đồng thời, theo dõi một đơn phát sinh từ gợi ý và đánh giá 30 tình huống tư vấn. Mỗi tình huống được lặp ba lần ở chế độ cục bộ và ba lần ở chế độ bật Gemini.
Cả 61 bài kiểm thử máy chủ và 20 ca đối chiếu giao diện với cơ sở dữ liệu đều đạt. Trong 20 lần hai khách cùng đặt mua đơn vị cuối cùng, mỗi lần hệ thống chỉ tạo một đơn và tồn kho về 0.
Mỗi chế độ đạt 90/90 lượt theo tiêu chí tự động. Trung vị thời gian xử lý là 172 ms ở chế độ cục bộ và 1.225 ms khi bật Gemini. Trong 90 lượt của chế độ thứ hai, Gemini trực tiếp cung cấp 51 phản hồi.
Lời giải thích khớp với thành phần bộ phụ kiện ở 18/18 lượt cục bộ và 12/18 lượt bật Gemini. Sáu lượt còn lại nêu thêm chuột hoặc giá đỡ. Sau khi hệ thống chuyển sang viết lời giải thích từ danh sách đã lọc, cả 18 lượt kiểm tra hồi quy cục bộ đều khớp. Cần đo lại trực tuyến để đánh giá kết quả khi sử dụng dịch vụ thực tế.""")
para('Từ khóa: thương mại điện tử, hệ tư vấn hội thoại, quản lý tồn kho, trí tuệ nhân tạo.',0,italic=True,before=8)
h('MỤC LỤC',1,True);toc()
h('DANH MỤC VIẾT TẮT',1,True)
tb("""AI|Artificial Intelligence (Trí tuệ nhân tạo)
API|Application Programming Interface (Giao diện lập trình ứng dụng)
COD|Cash on Delivery (Thanh toán khi nhận hàng)
CSS|Cascading Style Sheets (Ngôn ngữ định kiểu trang web)
CSV|Comma-Separated Values (Dữ liệu phân tách bằng dấu phẩy)
HTML|HyperText Markup Language (Ngôn ngữ đánh dấu siêu văn bản)
HTTP|Hypertext Transfer Protocol (Giao thức truyền tải siêu văn bản)
ID|Identifier (Mã định danh)
JSON|JavaScript Object Notation (Định dạng trao đổi dữ liệu văn bản)
JWT|JSON Web Token (Mã thông báo web dạng JSON)
LLM|Large Language Model (Mô hình ngôn ngữ lớn)
PD|Power Delivery (Giao thức cấp nguồn)
QR|Quick Response (Mã phản hồi nhanh)
RAG|Retrieval-Augmented Generation (Sinh văn bản tăng cường truy xuất)
SKU|Stock Keeping Unit (Mã định danh mặt hàng trong kho)
TMĐT|Thương mại điện tử
TP.HCM|Thành phố Hồ Chí Minh
USB|Universal Serial Bus (Chuẩn kết nối nối tiếp đa dụng)
USD|United States Dollar (Đô la Mỹ)
VietQR|Tên gọi của giải pháp chuyển khoản bằng mã QR tại Việt Nam""",[2.62,13.38],12.5,4,head=False)
h('DANH MỤC BẢNG BIỂU',1,True);toc('TenBang')
h('DANH MỤC HÌNH ẢNH',1,True);toc('TenHinh')
section('decimal')
for part in ['intro','methods','results','end']:
 f=D/(part+'.py')
 exec(compile(f.read_text(encoding='utf-8-sig'),str(f),'exec'))
print(len(d.paragraphs),len(d.tables),len(d.inline_shapes))
d.save(Path(sys.argv[1]) if len(sys.argv)>1 else D/'tltn_final.docx')



