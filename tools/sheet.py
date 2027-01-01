import sys
from PIL import Image
out,cols,fs=sys.argv[1],int(sys.argv[2]),sys.argv[3:]
im=[Image.open(f).convert('RGB') for f in fs];w,h=im[0].size;cols=min(cols,len(im));rows=-(-len(im)//cols)
S=Image.new('RGB',(cols*(w+4),rows*(h+4)))
for i,x in enumerate(im):S.paste(x,((i%cols)*(w+4),(i//cols)*(h+4)))
S.save(out)
