###################################
# make sure you've got these environment variables set with your directory structure
###################################
set LASZIP_INCLUDE_DIRS=C:\Job\pointcloud\c_workspace\dot_converter\lastools\master\LASzip\dll
set LASZIP_LIBRARY=C:\Job\pointcloud\c_workspace\dot_converter\lastools\master\LASzip\Release\LASzip.lib

set BOOST_ROOT=C:\Program Files\boost\boost_1_60_0
set BOOST_LIBRARYDIR=C:\Program Files\boost\boost_1_60_0\stage\lib

###################################
# smrceant: this is sufficient to do just once, if you have done that already, you can comment it out
# compile boost
###################################
#cd boostDir
#cd C:\Program Files\boost\boost_1_60_0
#b2 toolset=msvc-14.0 address-model=64 link=static link=shared threading=multi --build-type=complete stage --width-system --with-thread --with-filesystem --with-program_options --with-regex

###################################
# checkout PotreeConverter
###################################

# TODO wont develop branch cause problems???

cd C:\Job\pointcloud\c_workspace\dot_converter\
mkdir converter
cd converter

git clone https://github.com/potree/PotreeConverter.git develop
cd develop
mkdir build
cd build

###################################
# VS2015 64bit project
###################################
cmake -G "Visual Studio 14 2015 Win64" -DBoost_USE_STATIC_LIBS=ON -DBOOST_ROOT=%BOOST_ROOT% -DBOOST_LIBRARYDIR=%BOOST_LIBRARYDIR% -DLASZIP_INCLUDE_DIRS=%LASZIP_INCLUDE_DIRS% -DLASZIP_LIBRARY=%LASZIP_LIBRARY%  ..\

# copy ./PotreeConverter/resources/page_template to your binary working directory.