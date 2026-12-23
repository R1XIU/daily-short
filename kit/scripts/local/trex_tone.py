"""measure.py's picture numbers on a folder of stills: python trex_tone.py <dir>"""
import sys, glob, cv2, numpy as np
R=[]
for f in sorted(glob.glob(sys.argv[1]+'/*.png')):
    im=cv2.resize(cv2.imread(f),(108,192),interpolation=cv2.INTER_AREA); y=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY); h=cv2.cvtColor(im,cv2.COLOR_BGR2HSV)
    R.append([y.mean()/255,np.percentile(y,3)/255,np.percentile(y,97)/255,h[...,1].mean()/255]); print(f[-9:-4],*[f'{v:.2f}' for v in R[-1]])
print('median mean/black/white/sat',np.round(np.median(R,axis=0),3))
