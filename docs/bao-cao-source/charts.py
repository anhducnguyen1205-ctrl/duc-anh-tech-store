from pathlib import Path
import matplotlib as mpl
mpl.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch,Rectangle
from matplotlib.lines import Line2D
D=Path(__file__).parent
plt.rcParams.update({'font.family':'Times New Roman','font.size':12,'axes.unicode_minus':False})
navy='#1a4054'; teal='#007668'; brown='#A34B21';ink='#14212a'
def save(fig,name):
 fig.savefig(D/(name+'.png'),dpi=320,bbox_inches='tight',pad_inches=.065,facecolor='white')
 plt.close(fig)
def diagram():
 fig,ax=plt.subplots(figsize=(8.4,5.8))
 fig.subplots_adjust(left=0,right=1,bottom=0,top=1)
 ax.set_xlim(0,12);ax.set_ylim(0,9);ax.axis('off')
 def entity(cx,cy,title,attrs,w=3.12,h=2.24):
  x,y=cx-w/2,cy+h/2
  ax.add_patch(Rectangle((x,y-h),w,h,facecolor='white',edgecolor=navy,lw=1.1,zorder=2))
  ax.add_patch(Rectangle((x,y-.61),w,.61,facecolor='#DFEDF0',edgecolor=navy,zorder=2))
  ax.text(cx,y-.30,title,ha='center',va='center',weight='bold',color=navy,fontsize=13.8)
  for i,a in enumerate(attrs):ax.text(x+.13,y-.89-.49*i,a,va='center',fontsize=12.2,color=ink)
 def link(a,b,la='1',lb='N'):
  x,y=a;u,v=b
  if x==u:
   y-=1.12;v+=1.12
   ax.plot([x,u],[y,v],color=navy,linewidth=1.3)
   for X,Y,L in [(x,y-.23,la),(u,v+.22,lb)]:ax.text(X+.11,Y,L,ha='left',va='center',fontsize=11.3)
  else:
   x+=1.56;u-=1.56
   ax.plot([x,u],[y,v],color=navy,linewidth=1.3)
   for X,Y,L in [(x+.23,y+.23,la),(u-.23,v+.23,lb)]:ax.text(X,Y,L,ha='center',va='center',fontsize=10.5)
 a,b,c=(1.66,7.77),(6,7.77),(10.34,7.77)
 d,e,f=(1.66,4.5),(6,4.5),(10.34,4.5)
 g,h,i=(1.66,1.23),(6,1.23),(10.34,1.23)
 entity(*a,'Người dùng',['Mã người dùng','Họ tên, thư điện tử','Vai trò'])
 entity(*b,'Đơn hàng',['Mã đơn, người đặt','Giao hàng, thu tiền','Tổng tiền, cờ hoàn'])
 entity(*c,'Yêu cầu hậu mãi',['Mã yêu cầu, mã đơn','Loại, lý do','Trạng thái xử lý'])
 entity(*d,'Đánh giá',['Mã đánh giá','Người viết, sản phẩm','Số sao, nội dung'])
 entity(*e,'Chi tiết đơn',['Mã đơn, sản phẩm','Đơn giá, số lượng','Giá vốn khi đặt'])
 entity(*f,'Phiếu giữ hàng',['Mã phiếu, sản phẩm','Hạn giữ, giờ hẹn','Trạng thái phiếu'])
 entity(*g,'Chi tiết nhập',['Mã phiếu nhập','Mã hàng, số lượng','Giá nhập một đơn vị'])
 entity(*h,'Sản phẩm',['Mã hàng, tên, nhóm','Giá bán, tồn khả dụng','Thông số, nhu cầu'])
 entity(*i,'Thẻ gợi ý',['Mã lượt, sản phẩm','Thời điểm mở thẻ','Thời điểm thêm giỏ'])
 link(a,b,'0..1','0..n');link(b,c,'1','0..1');link(a,d,'0..1','0..n');link(b,e,'1','1..n');link(e,h,'0..n','0..1')
 link(g,h,'0..n','0..1');link(h,i,'1','0..n')
 for x,dx,offset in [(1.65,4.87,.15),(10.35,7.13,-.15)]:
  ax.plot([x,x,dx,dx],[3.38,2.87,2.87,2.35],color=navy,linewidth=1.3)
  ax.text(x+offset*2,3.11,'0..n',va='center',ha='center',fontsize=10.6)
  ax.text(dx+offset*2,2.59,'1' if x<6 else '0..1',va='center',ha='center',fontsize=10.6)
 save(fig,'erd')
diagram()
def chart():
 names=['Nhu cầu','So sánh','Phối bộ','Thiếu thông tin','Không phù hợp']
 fig,ax=plt.subplots(figsize=(7.8,3.18))
 starts=[0]*5
 for label,values,col in [('Gemini',[29,16,6,0,0],navy),('Dự phòng hoặc danh mục',[1,2,12,0,0],teal),('Quy tắc',[0,0,0,12,12],brown)]:
  ax.barh(names,values,left=starts,height=.62,color=col,label=label)
  for i,(v,s) in enumerate(zip(values,starts)):
   if v:ax.text(s+v*.5,i,str(v),color='white',ha='center',va='center',weight='bold',fontsize=12.3)
  starts=[x+y for x,y in zip(starts,values)]
 ax.invert_yaxis();ax.set_xlim(0,30.3);ax.set_xticks(range(0,31,5))
 ax.set_xlabel('Số lượt trả lời',fontsize=13);ax.set_axisbelow(True);ax.grid(axis='x',color='#d7dbdd',lw=.75)
 ax.legend(loc='lower center',bbox_to_anchor=(.39,.99),ncol=3,frameon=False,handlelength=1.15,columnspacing=1.3)
 for s in ax.spines.values():s.set_visible(False)
 ax.tick_params(length=0,pad=6,labelsize=13)
 save(fig,'sources')
chart()
def latency():
 fig,ax=plt.subplots(figsize=(7.85,3.25))
 names=['Nhu cầu','So sánh','Phối bộ','Thiếu thông tin','Không phù hợp']
 for i,(x,y) in enumerate(zip([260.57,87.86,175.765,92.13,98.005],[1472.075,1538.47,321.89,92.915,94.06])):
  ax.plot([x,y],[i-.06,i+.06],lw=2.6,c='#b3c3cd',zorder=1)
  ax.scatter(x,i-.06,c=teal,marker='o',s=76,label='Cục bộ' if not i else None,zorder=4)
  ax.scatter(y,i+.06,c=brown,marker='D',s=60,label='Bật Gemini' if not i else None,zorder=5)
  if i<3:
   ax.text(x-36,i-.10,str(round(x)),ha='right',va='center',fontsize=12)
   ax.text(y+32,i+.06,f'{y:,.0f}'.replace(',','.'),ha='left',va='center',fontsize=12)
  else:ax.text(y+49,i,f'{round(x)} và {round(y)}',ha='left',va='center',fontsize=12)
 ax.set_yticks(range(5),names);ax.set_ylim(4.45,-.5);ax.set_xlim(-80,1770);ax.set_xticks([0,400,800,1200,1600],['0','400','800','1.200','1.600'])
 ax.set_xlabel('Trung vị thời gian xử lý (ms)',fontsize=13);ax.set_axisbelow(True);ax.grid(axis='x',color='#d7dbdd',lw=.75)
 ax.legend(loc='lower center',bbox_to_anchor=(.45,1),ncol=2,frameon=False)
 for s in ax.spines.values():s.set_visible(False)
 ax.tick_params(length=0,pad=8,labelsize=13)
 save(fig,'latency')
latency()
def usecase():
 fig,ax=plt.subplots(figsize=(9.2,5.6))
 fig.subplots_adjust(left=0,right=1,bottom=0,top=1)
 ax.set_xlim(0,14);ax.set_ylim(0,9.2);ax.axis('off')
 # System boundary
 ax.add_patch(FancyBboxPatch((2.45,0.45),9.1,8.3,boxstyle='round,pad=0.12,rounding_size=0.22',facecolor='white',edgecolor=navy,lw=1.3,zorder=1))
 ax.text(7.0,8.42,'Website Đức Anh Tech',ha='center',va='center',weight='bold',fontsize=13.6,color=ink)
 def actor(cx,cy,label):
  # Head
  circle=plt.Circle((cx,cy+0.48),0.21,facecolor='white',edgecolor=navy,lw=1.35,zorder=4)
  ax.add_patch(circle)
  # Body & limbs
  ax.plot([cx,cx],[cy+0.27,cy-0.22],color=navy,lw=1.35,zorder=4)
  ax.plot([cx-0.32,cx+0.32],[cy+0.10,cy+0.10],color=navy,lw=1.35,zorder=4)
  ax.plot([cx,cx-0.25],[cy-0.22,cy-0.62],color=navy,lw=1.35,zorder=4)
  ax.plot([cx,cx+0.25],[cy-0.22,cy-0.62],color=navy,lw=1.35,zorder=4)
  ax.text(cx,cy-0.88,label,ha='center',va='top',weight='bold',fontsize=11.5,color=ink)
 def oval(cx,cy,text,w=4.05,h=0.86):
  e=mpl.patches.Ellipse((cx,cy),w,h,facecolor='#EBF2F5',edgecolor=navy,lw=1.1,zorder=3)
  ax.add_patch(e)
  ax.text(cx,cy,text,ha='center',va='center',fontsize=11.2,color=ink,zorder=4)
  return cx,cy,w
 # Actors
 k_pos=(1.05,4.65)
 actor(*k_pos,'Khách hàng')
 s_pos=(12.95,7.35)
 w_pos=(12.95,4.85)
 a_pos=(12.95,2.15)
 actor(*s_pos,'Nhân viên\nbán hàng')
 actor(*w_pos,'Thủ kho')
 actor(*a_pos,'Quản trị viên')
 left_ucs=[
  (4.75,7.45,'Tra cứu và lọc sản phẩm'),
  (4.75,6.28,'Tư vấn, so sánh, phối bộ AI'),
  (4.75,5.11,'Kiểm tra tương thích thiết bị'),
  (4.75,3.94,'Đặt giữ hàng 24 giờ tại quầy'),
  (4.75,2.77,'Đặt mua COD hoặc VietQR'),
  (4.75,1.60,'Theo dõi đơn, đánh giá, đổi trả'),
 ]
 right_ucs=[
  (9.25,7.45,'Xử lý đơn và phiếu giữ hàng',[s_pos,a_pos]),
  (9.25,6.12,'Lập và tra cứu phiếu nhập kho',[w_pos,a_pos]),
  (9.25,4.78,'Quản lý danh mục và biên tập AI',[a_pos]),
  (9.25,3.45,'Đối soát VietQR và xử lý hậu mãi',[a_pos]),
  (9.25,2.12,'Phân quyền tài khoản và mã ưu đãi',[a_pos]),
  (9.25,0.95,'Xem báo cáo doanh thu và hiệu quả AI',[a_pos]),
 ]
 for cx,cy,lbl in left_ucs:
  oval(cx,cy,lbl)
  ax.plot([k_pos[0]+0.36,cx-2.02],[k_pos[1]+0.05,cy],color=navy,lw=1.05,zorder=2)
 for cx,cy,lbl,actors in right_ucs:
  oval(cx,cy,lbl,w=4.15)
  for ac in actors:
   ls='--' if (ac==a_pos and len(actors)>1) else '-'
   al=0.65 if ls=='--' else 1.0
   ax.plot([cx+2.07,ac[0]-0.38],[cy,ac[1]+0.05],color=navy,lw=1.05,linestyle=ls,alpha=al,zorder=2)
 save(fig,'usecase')
usecase()
