"""Khung trang bìa gắn vào đoạn văn đầu trang, độc lập với viền của tài liệu."""
from lxml import etree


def cover_frame(page):
    # Vị trí tính bằng point, trùng tâm nét đôi trên bìa khổ A4.
    x, y, width, height = 64.95, 50.64, 493.87, 740.62
    shape_id = 500 + page
    emu = 12700
    cx, cy = round(width * emu), round(height * emu)
    # DrawingML cho Word và VML dự phòng cho trình đọc cũ.
    return etree.fromstring(f"""
    <mc:AlternateContent
        xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"
        xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
        xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
        xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
        xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"
        xmlns:v="urn:schemas-microsoft-com:vml"
        xmlns:w10="urn:schemas-microsoft-com:office:word">
      <mc:Choice Requires="wps">
        <w:drawing>
          <wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0"
                     relativeHeight="{shape_id}" behindDoc="1" locked="1"
                     layoutInCell="1" allowOverlap="1">
            <wp:simplePos x="0" y="0"/>
            <wp:positionH relativeFrom="page"><wp:posOffset>{round(x * emu)}</wp:posOffset></wp:positionH>
            <wp:positionV relativeFrom="page"><wp:posOffset>{round(y * emu)}</wp:posOffset></wp:positionV>
            <wp:extent cx="{cx}" cy="{cy}"/>
            <wp:wrapNone/>
            <wp:docPr id="{shape_id}" name="Khung bìa {page}"/>
            <wp:cNvGraphicFramePr/>
            <a:graphic>
              <a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingShape">
                <wps:wsp>
                  <wps:cNvSpPr/>
                  <wps:spPr>
                    <a:xfrm><a:off x="0" y="0"/><a:ext cx="{cx}" cy="{cy}"/></a:xfrm>
                    <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
                    <a:noFill/>
                    <a:ln w="{round(4.32 * emu)}" cmpd="dbl">
                      <a:solidFill><a:srgbClr val="1F3A52"/></a:solidFill>
                      <a:prstDash val="solid"/><a:miter lim="800000"/>
                    </a:ln>
                  </wps:spPr>
                  <wps:bodyPr/>
                </wps:wsp>
              </a:graphicData>
            </a:graphic>
          </wp:anchor>
        </w:drawing>
      </mc:Choice>
      <mc:Fallback>
        <w:pict>
          <v:rect id="CoverFrame{page}" filled="f" strokecolor="#1F3A52"
                  strokeweight="4.32pt"
                  style="position:absolute;margin-left:{x}pt;margin-top:{y}pt;width:{width}pt;height:{height}pt;z-index:-251658240;mso-position-horizontal-relative:page;mso-position-vertical-relative:page">
            <v:stroke linestyle="thinThin" joinstyle="miter"/>
            <w10:wrap type="none" anchorx="page" anchory="page"/>
          </v:rect>
        </w:pict>
      </mc:Fallback>
    </mc:AlternateContent>""".encode("utf-8"))
